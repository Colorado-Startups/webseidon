//! Phase 1 $0 Cloudflare deployment via Direct Upload Assets + multi-module ES Worker.
//! Reuses `character_kit_core::cloudflare` for account/subdomain/script/static-asset APIs,
//! retries, validations, asset hashing, and token redaction.

use character_kit_core::cloudflare as core_cf;
use serde_json::{Value, json};

use crate::artifact::{REQUIRED_RUN_WORKER_FIRST, ValidatedArtifact};

pub use character_kit_core::cloudflare::{
    API, DeployError, validate_account_id, validate_script_name, validate_subdomain,
};
#[cfg(test)]
use character_kit_core::cloudflare::scrub;

fn contains_bytes(haystack: &[u8], needle: &[u8]) -> bool {
    !needle.is_empty() && haystack.windows(needle.len()).any(|w| w == needle)
}

fn pick_boundary(meta_bytes: &[u8], artifact: &ValidatedArtifact) -> Result<String, DeployError> {
    let candidates = [
        "WebseidonArtifactBoundary7e9a2b4c",
        "WebseidonArtifactBoundary91f3d5e7",
        "WebseidonArtifactBoundary2a4c6e8f",
        "WebseidonArtifactBoundary5b7d9f1a",
    ];
    for candidate in candidates {
        let needle = candidate.as_bytes();
        if contains_bytes(meta_bytes, needle) {
            continue;
        }
        if artifact.worker_modules.iter().any(|m| contains_bytes(&m.bytes, needle)) {
            continue;
        }
        return Ok(candidate.to_owned());
    }
    Err(DeployError::Local(String::from(
        "Multipart boundary collided with Worker bundle content",
    )))
}

/// Builds a multi-module Cloudflare Workers ES upload multipart form with scoped `run_worker_first`.
pub fn build_artifact_worker_multipart(
    artifact: &ValidatedArtifact,
    assets_jwt: Option<&str>,
) -> Result<(String, Vec<u8>), DeployError> {
    let mut meta = json!({
        "main_module": artifact.manifest.main_module,
        "compatibility_date": artifact.manifest.config.compatibility_date,
        "bindings": [
            { "type": "assets", "name": "ASSETS" }
        ]
    });
    if !artifact.manifest.config.compatibility_flags.is_empty() {
        meta["compatibility_flags"] = Value::Array(
            artifact
                .manifest
                .config
                .compatibility_flags
                .iter()
                .cloned()
                .map(Value::String)
                .collect(),
        );
    }
    if let Some(jwt) = assets_jwt {
        let mut config = json!({
            "run_worker_first": REQUIRED_RUN_WORKER_FIRST
        });
        if let Some(headers_entry) = artifact.assets.iter().find(|a| a.path == "/_headers") {
            let headers_text = std::str::from_utf8(&headers_entry.bytes)
                .map_err(|_| DeployError::Local(String::from("Static /_headers must be valid UTF-8")))?;
            config["_headers"] = Value::String(headers_text.to_owned());
        }
        meta["assets"] = json!({
            "jwt": jwt,
            "config": config
        });
    }
    let meta_bytes = serde_json::to_vec(&meta).map_err(|e| DeployError::Local(e.to_string()))?;
    let boundary = pick_boundary(&meta_bytes, artifact)?;

    let mut body = Vec::new();
    let push_part = |buf: &mut Vec<u8>, disp: &str, ct: &str, data: &[u8]| {
        buf.extend_from_slice(
            format!("--{boundary}\r\nContent-Disposition: {disp}\r\nContent-Type: {ct}\r\n\r\n")
                .as_bytes(),
        );
        buf.extend_from_slice(data);
        buf.extend_from_slice(b"\r\n");
    };
    push_part(&mut body, "form-data; name=\"metadata\"", "application/json", &meta_bytes);
    for module in &artifact.worker_modules {
        let disp = format!("form-data; name=\"{0}\"; filename=\"{0}\"", module.path);
        push_part(&mut body, &disp, &module.content_type, &module.bytes);
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    Ok((format!("multipart/form-data; boundary={boundary}"), body))
}

pub struct Client<'a> {
    pub http: &'a reqwest::Client,
    pub base: &'a str,
    pub bearer: &'a str,
}

impl<'a> Client<'a> {
    fn core(&self) -> core_cf::Api<'a> {
        core_cf::Api::with_base(self.http, self.base, self.bearer)
    }

    pub async fn script_exists(
        &self,
        account_id: &str,
        script_name: &str,
    ) -> Result<bool, DeployError> {
        let acct = validate_account_id(account_id)?;
        let script = validate_script_name(script_name)?;
        self.core().script_exists(acct, &script).await
    }

    /// Uploads all static assets via `character_kit_core::cloudflare::Api::upload_static_assets`
    /// and deploys the verified multi-module Worker bundle only after asset upload succeeds.
    pub async fn deploy_artifact(
        &self,
        account_id: &str,
        script_name: &str,
        artifact: &ValidatedArtifact,
    ) -> Result<String, DeployError> {
        let acct = validate_account_id(account_id)?;
        let script = validate_script_name(script_name)?;
        let core = self.core();
        let _sub = validate_subdomain(&core.workers_subdomain(acct).await?)?;

        let static_assets: Vec<core_cf::StaticAsset<'_>> = artifact
            .assets
            .iter()
            .filter(|a| a.path != "/_headers")
            .map(|a| core_cf::StaticAsset {
                path: a.path.as_str(),
                content_type: a.content_type.as_str(),
                bytes: a.bytes.as_slice(),
            })
            .collect();

        let jwt = core.upload_static_assets(acct, &script, &static_assets).await?;
        let (ct, body) = build_artifact_worker_multipart(artifact, jwt.as_deref())?;
        core.upload_script(acct, &script, &ct, body).await?;
        core.enable_subdomain(acct, &script).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::artifact::{test_helpers::make_signed_artifact, validate_artifact_json};
    use base64::Engine as _;
    use std::net::Ipv4Addr;
    use tokio::{
        io::{AsyncReadExt, AsyncWriteExt},
        net::{TcpListener, TcpStream},
    };

    const ACCT: &str = "0123456789abcdef0123456789abcdef";
    const COMMIT: &str = "0123456789abcdef0123456789abcdef01234567";

    async fn read_http_req(sock: &mut TcpStream) -> (String, String) {
        let mut buf = Vec::new();
        let mut chunk = [0u8; 8192];
        loop {
            if let Some(end) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                let head = String::from_utf8_lossy(&buf[..end]).into_owned();
                let len: usize = head
                    .lines()
                    .find_map(|l| {
                        l.split_once(':')
                            .filter(|(k, _)| k.eq_ignore_ascii_case("content-length"))
                            .and_then(|(_, v)| v.trim().parse().ok())
                    })
                    .unwrap_or(0);
                if buf.len() >= end + 4 + len {
                    let first = head.lines().next().unwrap_or("").to_owned();
                    let body = String::from_utf8_lossy(&buf[end + 4..end + 4 + len]).into_owned();
                    return (first, format!("{head}\r\n\r\n{body}"));
                }
            }
            let n = sock.read(&mut chunk).await.unwrap();
            if n == 0 {
                break;
            }
            buf.extend_from_slice(&chunk[..n]);
        }
        (String::new(), String::from_utf8_lossy(&buf).into_owned())
    }

    fn seeded_artifact(html: &[u8], worker: &[u8], harbor: &[u8]) -> ValidatedArtifact {
        let headers = b"/*\n  X-Content-Type-Options: nosniff\n";
        let (raw, digest) = make_signed_artifact(
            COMMIT,
            html,
            Some(headers),
            vec![
                ("worker.mjs", "application/javascript+module", worker),
                ("harbor.json", "application/json", harbor),
            ],
        );
        validate_artifact_json(&raw, &digest).unwrap()
    }

    #[test]
    fn multipart_includes_all_modules_scoped_run_worker_first_and_redacts_tokens() {
        let artifact = seeded_artifact(
            b"<h1>Custom Real HTML</h1>",
            b"import site from './harbor.json'; export default { fetch() { return new Response(site.siteName); } };",
            br#"{"siteName":"edited-harbor"}"#,
        );
        let (ct, body) = build_artifact_worker_multipart(&artifact, Some("jwt_123")).unwrap();
        assert!(ct.starts_with("multipart/form-data; boundary=WebseidonArtifactBoundary"));
        let text = String::from_utf8_lossy(&body);
        assert!(text.contains("\"run_worker_first\":[\"/mcp\",\"/api/*\"]"));
        assert!(!text.contains("\"run_worker_first\":true"));
        assert!(text.contains("\"_headers\":\"/*\\n  X-Content-Type-Options: nosniff\\n\""));
        assert!(text.contains("\"compatibility_flags\":[\"webcrypto_modern_algorithms\"]"));
        assert!(text.contains("name=\"worker.mjs\"; filename=\"worker.mjs\""));
        assert!(text.contains("name=\"harbor.json\"; filename=\"harbor.json\""));
        assert!(text.contains("Content-Type: application/json"));
        assert!(text.contains("edited-harbor"));
        assert!(!text.contains("r2_buckets"));
        assert!(!text.contains("d1_databases"));
        assert_eq!(scrub("bad secret_abc_999 failed", "secret_abc_999"), "bad ... failed");
    }

    #[test]
    fn deploy_artifact_uploads_real_assets_and_all_worker_modules_end_to_end() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let html = b"<!doctype html><html><body><h1>Edited Seeded Site</h1></body></html>";
            let headers = b"/*\n  X-Content-Type-Options: nosniff\n";
            let worker = b"import h from './harbor.json'; export default { fetch() { return new Response(h.siteName); } };";
            let harbor = br#"{"siteName":"real-edited-site"}"#;
            let artifact = seeded_artifact(html, worker, harbor);

            let html_hash = core_cf::asset_manifest_hash_hex("text/html; charset=utf-8", html);
            let hdr_hash = core_cf::asset_manifest_hash_hex("text/plain; charset=utf-8", headers);

            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let (tx, rx) = tokio::sync::oneshot::channel();
            tokio::spawn(async move {
                let mut seen = Vec::new();
                // 0: subdomain, 1: assets-upload-session, 2: assets/upload,
                // 3: PUT script, 4: subdomain, 5: POST enable subdomain
                for step in 0..6 {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let (first, full) = read_http_req(&mut sock).await;
                    seen.push((first, full));
                    let body = match step {
                        0 | 4 => String::from(r#"{"success":true,"result":{"subdomain":"co-harbor"}}"#),
                        1 => format!(
                            r#"{{"success":true,"result":{{"jwt":"sess_jwt","buckets":[["{html_hash}"]]}}}}"#
                        ),
                        2 => String::from(r#"{"success":true,"result":{"jwt":"final_assets_jwt"}}"#),
                        _ => String::from(r#"{"success":true,"result":{"id":"ok"}}"#),
                    };
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
                let _ = tx.send(seen);
            });

            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: "tok_cf_mock" };
            let url = client.deploy_artifact(ACCT, "harbor-site", &artifact).await.unwrap();
            assert_eq!(url, "https://harbor-site.co-harbor.workers.dev");

            let seen = rx.await.unwrap();
            // Verify /_headers is EXCLUDED from both assets-upload-session manifest and asset upload,
            // and emitted verbatim inside metadata.assets.config._headers.
            assert!(seen[1].1.contains("\"/index.html\""), "missing /index.html in session manifest");
            assert!(!seen[1].1.contains("/_headers"), "/_headers must not appear in asset upload manifest");
            assert!(!seen[1].1.contains(&hdr_hash), "/_headers hash must not appear in asset upload manifest");

            let html_b64 = base64::engine::general_purpose::STANDARD.encode(html);
            let hdr_b64 = base64::engine::general_purpose::STANDARD.encode(headers);
            assert!(seen[2].1.contains(&html_b64), "missing edited html in asset upload");
            assert!(!seen[2].1.contains(&hdr_b64), "/_headers must not be uploaded as a static asset");

            // Verify Worker PUT contains real worker.mjs + harbor.json, _headers in metadata.assets.config,
            // and zero placeholder text.
            assert!(seen[3].0.starts_with(&format!("PUT /accounts/{ACCT}/workers/scripts/harbor-site ")));
            assert!(seen[3].1.contains("\"_headers\":\"/*\\n  X-Content-Type-Options: nosniff\\n\""));
            assert!(seen[3].1.contains("\"run_worker_first\":[\"/mcp\",\"/api/*\"]"));
            assert!(seen[3].1.contains("real-edited-site"));
            assert!(seen[3].1.contains("name=\"worker.mjs\"; filename=\"worker.mjs\""));
            assert!(seen[3].1.contains("name=\"harbor.json\"; filename=\"harbor.json\""));
            assert!(!seen[3].1.contains("Deployed by Webseidon on Cloudflare Free Workers"));
        });
    }

    #[test]
    fn partial_asset_upload_failure_aborts_before_any_worker_put() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let html = b"<h1>Fail Before Put</h1>";
            let html_hash = core_cf::asset_manifest_hash_hex("text/html; charset=utf-8", html);
            let (raw, digest) = make_signed_artifact(
                COMMIT,
                html,
                None,
                vec![("worker.mjs", "application/javascript+module", b"export default {};")],
            );
            let artifact = validate_artifact_json(&raw, &digest).unwrap();

            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let worker_put_seen = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
            let put_flag = worker_put_seen.clone();
            tokio::spawn(async move {
                // 0: subdomain, 1: assets-upload-session, 2: assets/upload -> 500 error
                for step in 0..3 {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let (first, _) = read_http_req(&mut sock).await;
                    if first.starts_with("PUT ") {
                        put_flag.store(true, std::sync::atomic::Ordering::SeqCst);
                    }
                    let (status, body) = match step {
                        0 => ("200 OK", String::from(r#"{"success":true,"result":{"subdomain":"co-harbor"}}"#)),
                        1 => ("200 OK", format!(r#"{{"success":true,"result":{{"jwt":"sess_jwt","buckets":[["{html_hash}"]]}}}}"#)),
                        _ => ("500 Internal Server Error", String::from(r#"{"success":false,"errors":[{"code":10000,"message":"Upload failed"}]}"#)),
                    };
                    let resp = format!(
                        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });

            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: "tok_cf_mock" };
            assert!(client.deploy_artifact(ACCT, "harbor-site", &artifact).await.is_err());
            assert!(!worker_put_seen.load(std::sync::atomic::Ordering::SeqCst));
        });
    }

    #[test]
    fn script_exists_distinguishes_missing_and_live_workers_and_validates_locally() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let hits = std::sync::Arc::new(std::sync::atomic::AtomicUsize::new(0));
            let hits_srv = hits.clone();
            tokio::spawn(async move {
                for status in ["404 Not Found", "200 OK"] {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    hits_srv.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                    let mut buf = [0u8; 2048];
                    let _ = sock.read(&mut buf).await.unwrap();
                    let body = r#"{"success":true}"#;
                    let resp = format!(
                        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: "tok" };

            assert!(matches!(client.script_exists(ACCT, "../bad/name").await, Err(DeployError::Local(_))));
            assert!(matches!(client.script_exists("bad-account", "new-site").await, Err(DeployError::Local(_))));
            assert_eq!(hits.load(std::sync::atomic::Ordering::SeqCst), 0);

            assert!(!client.script_exists(ACCT, "new-site").await.unwrap());
            assert!(client.script_exists(ACCT, "live-site").await.unwrap());
            assert_eq!(hits.load(std::sync::atomic::Ordering::SeqCst), 2);
        });
    }

    #[test]
    fn http_401_and_403_map_to_expired_and_no_access_without_leaking_bearer() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let secret = "cf_secret_tok_never_echo";
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                for (status, body) in [
                    ("401 Unauthorized", r#"{"success":false,"errors":[{"code":10000,"message":"Invalid token cf_secret_tok_never_echo"}]}"#),
                    ("403 Forbidden", r#"{"success":false,"errors":[{"code":10000,"message":"Forbidden cf_secret_tok_never_echo"}]}"#),
                ] {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let mut buf = [0u8; 2048];
                    let _ = sock.read(&mut buf).await.unwrap();
                    let resp = format!(
                        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: secret };
            let err401 = client.script_exists(ACCT, "my-site").await.unwrap_err();
            assert_eq!(err401, DeployError::Expired);
            assert!(!err401.to_string().contains(secret));

            let err403 = client.script_exists(ACCT, "my-site").await.unwrap_err();
            assert_eq!(err403, DeployError::NoAccess);
            assert!(!err403.to_string().contains(secret));
        });
    }
}
