//! Phase 1 $0 Cloudflare deployment via Direct Upload Assets + Streamable HTTP /mcp Worker.
//! Delegates shared Workers/subdomain API calls, retries, validations, asset hashing, and token
//! redaction to `character_kit_core::cloudflare`.

use base64::Engine as _;
use character_kit_core::cloudflare as core_cf;
use reqwest::Method;
use serde_json::{Value, json};

pub use character_kit_core::cloudflare::{
    API, DeployError, asset_hash_hex, scrub, validate_account_id, validate_script_name,
    validate_subdomain,
};

pub fn build_worker_multipart(worker_js: &str, assets_jwt: Option<&str>) -> (String, Vec<u8>) {
    let boundary = "WebseidonBoundary7e9a2b";
    let mut meta = json!({
        "main_module": "worker.mjs",
        "compatibility_date": "2026-12-01",
        "bindings": [
            { "type": "assets", "name": "ASSETS" }
        ]
    });
    if let Some(jwt) = assets_jwt {
        meta["assets"] = json!({
            "jwt": jwt,
            "config": {
                "run_worker_first": ["/mcp", "/api/*"]
            }
        });
    }
    let mut body = Vec::new();
    let push_part = |buf: &mut Vec<u8>, disp: &str, ct: &str, data: &[u8]| {
        buf.extend_from_slice(
            format!("--{boundary}\r\nContent-Disposition: {disp}\r\nContent-Type: {ct}\r\n\r\n").as_bytes(),
        );
        buf.extend_from_slice(data);
        buf.extend_from_slice(b"\r\n");
    };
    push_part(&mut body, "form-data; name=\"metadata\"", "application/json", meta.to_string().as_bytes());
    push_part(&mut body, "form-data; name=\"worker.mjs\"; filename=\"worker.mjs\"", "application/javascript+module", worker_js.as_bytes());
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    (format!("multipart/form-data; boundary={boundary}"), body)
}

pub fn build_asset_upload_multipart(parts: &[(&str, &str, &[u8])]) -> (String, Vec<u8>) {
    let boundary = "WebseidonAssetBoundary4f8a1c";
    let mut body = Vec::new();
    for (hash, mime, raw) in parts {
        let b64 = base64::engine::general_purpose::STANDARD.encode(raw);
        body.extend_from_slice(
            format!("--{boundary}\r\nContent-Disposition: form-data; name=\"{hash}\"\r\nContent-Type: {mime}\r\n\r\n").as_bytes(),
        );
        body.extend_from_slice(b64.as_bytes());
        body.extend_from_slice(b"\r\n");
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    (format!("multipart/form-data; boundary={boundary}"), body)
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

    async fn call_json(&self, method: Method, path: &str, body: Option<(String, Vec<u8>)>) -> Result<Value, DeployError> {
        let mut req = self.http.request(method, format!("{}{path}", self.base)).bearer_auth(self.bearer);
        if let Some((ct, bytes)) = body {
            req = req.header("content-type", ct).body(bytes);
        }
        let resp = req.send().await.map_err(|e| DeployError::Network(scrub(&e.without_url().to_string(), self.bearer)))?;
        let status = resp.status().as_u16();
        let text = resp.text().await.map_err(|e| DeployError::Network(scrub(&e.to_string(), self.bearer)))?;
        let parsed: Value = serde_json::from_str(&text).unwrap_or(Value::Null);
        if (200..300).contains(&status) && parsed["success"] == true {
            return Ok(parsed.get("result").cloned().unwrap_or(Value::Null));
        }
        if status == 401 { return Err(DeployError::Expired); }
        if status == 403 { return Err(DeployError::NoAccess); }
        let msg = parsed["errors"].as_array()
            .and_then(|arr| arr.first())
            .and_then(|e| e["message"].as_str())
            .unwrap_or("Cloudflare refused request");
        Err(DeployError::Refused(scrub(msg, self.bearer)))
    }

    pub async fn script_exists(&self, account_id: &str, script_name: &str) -> Result<bool, DeployError> {
        let acct = validate_account_id(account_id)?;
        let script = validate_script_name(script_name)?;
        self.core().script_exists(acct, &script).await
    }

    pub async fn deploy_static_site(
        &self,
        account_id: &str,
        script_name: &str,
        index_html: &[u8],
        worker_js: &str,
    ) -> Result<String, DeployError> {
        let acct = validate_account_id(account_id)?;
        let script = validate_script_name(script_name)?;
        let core = self.core();
        let _sub = validate_subdomain(&core.workers_subdomain(acct).await?)?;

        let hash = asset_hash_hex(index_html);
        let manifest = json!({ "manifest": { "/index.html": { "hash": hash, "size": index_html.len() } } });
        let session = self.call_json(
            Method::POST,
            &format!("/accounts/{acct}/workers/scripts/{script}/assets-upload-session"),
            Some((String::from("application/json"), manifest.to_string().as_bytes().to_vec())),
        ).await?;

        let jwt = if let Some(buckets) = session["buckets"].as_array().filter(|b| !b.is_empty()) {
            let mut active_jwt = session["jwt"].as_str()
                .ok_or_else(|| DeployError::Refused(String::from("Asset upload session missing JWT")))?
                .to_owned();
            let mut completion_jwt = None;
            for bucket in buckets {
                let Some(hashes) = bucket.as_array() else { continue; };
                if hashes.is_empty() { continue; }
                let mut parts = Vec::new();
                for h_val in hashes {
                    let Some(h) = h_val.as_str() else { continue; };
                    if h == hash {
                        parts.push((h, "text/html", index_html));
                    }
                }
                if parts.is_empty() {
                    return Err(DeployError::Refused(String::from("Cloudflare requested unknown asset hash")));
                }
                let form = build_asset_upload_multipart(&parts);
                let up = Client { http: self.http, base: self.base, bearer: &active_jwt }
                    .call_json(
                        Method::POST,
                        &format!("/accounts/{acct}/workers/assets/upload?base64=true"),
                        Some(form),
                    )
                    .await
                    .map_err(|e| match e {
                        DeployError::Expired => DeployError::Refused(String::from(
                            "Asset upload session JWT was rejected; retry deploy.",
                        )),
                        other => other,
                    })?;
                if let Some(next_jwt) = up["jwt"].as_str().filter(|s| !s.is_empty()) {
                    active_jwt = next_jwt.to_owned();
                    completion_jwt = Some(active_jwt.clone());
                }
            }
            Some(completion_jwt.ok_or_else(|| DeployError::Refused(String::from("Asset upload finished without completion JWT")))?)
        } else {
            session["jwt"].as_str().filter(|s| !s.is_empty()).map(ToOwned::to_owned)
        };

        let (ct, body) = build_worker_multipart(worker_js, jwt.as_deref());
        core.upload_script(acct, &script, &ct, body).await?;
        core.enable_subdomain(acct, &script).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;
    use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener};

    #[test]
    fn multipart_scopes_run_worker_first_and_redacts_tokens() {
        let (_ct, body) = build_worker_multipart("export default { async fetch() {} }", Some("jwt_123"));
        let text = String::from_utf8_lossy(&body);
        assert!(text.contains("\"run_worker_first\":[\"/mcp\",\"/api/*\"]"));
        assert!(!text.contains("\"run_worker_first\":true"));
        assert!(!text.contains("r2_buckets"));
        assert!(!text.contains("d1_databases"));
        assert_eq!(scrub("bad secret_abc_999 failed", "secret_abc_999"), "bad ... failed");
    }

    #[test]
    fn direct_asset_upload_and_worker_deploy_end_to_end_mock() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let index = b"<h1>Webseidon</h1>";
            let hash = asset_hash_hex(index);
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let (tx, rx) = tokio::sync::oneshot::channel();
            let bucket_hash = hash.clone();
            tokio::spawn(async move {
                let mut captured_upload = String::new();
                // 0: workers_subdomain, 1: assets-upload-session, 2: assets/upload,
                // 3: upload_script, 4: workers_subdomain (enable_subdomain), 5: enable_subdomain POST
                for step in 0..6 {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let mut buf = [0u8; 8192];
                    let n = sock.read(&mut buf).await.unwrap();
                    let req_text = String::from_utf8_lossy(&buf[..n]).into_owned();
                    if step == 2 {
                        captured_upload = req_text;
                    }
                    let body = match step {
                        0 | 4 => String::from(r#"{"success":true,"result":{"subdomain":"co-harbor"}}"#),
                        1 => format!(r#"{{"success":true,"result":{{"jwt":"sess_jwt","buckets":[["{bucket_hash}"]]}}}}"#),
                        2 => String::from(r#"{"success":true,"result":{"jwt":"final_assets_jwt"}}"#),
                        _ => String::from(r#"{"success":true,"result":{"id":"ok"}}"#),
                    };
                    let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
                let _ = tx.send(captured_upload);
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: "tok_cf_mock" };
            let url = client.deploy_static_site("0123456789abcdef0123456789abcdef", "harbor-site", index, "export default {}").await.unwrap();
            assert_eq!(url, "https://harbor-site.co-harbor.workers.dev");
            let upload_req = rx.await.unwrap().to_ascii_lowercase();
            assert!(upload_req.contains("multipart/form-data; boundary=webseidonassetboundary4f8a1c"), "{upload_req}");
            assert!(upload_req.contains("content-type: text/html"), "{upload_req}");
            assert!(upload_req.contains(&format!("name=\"{}\"", hash.to_ascii_lowercase())), "{upload_req}");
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
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: "tok" };

            // Invalid script_name and account_id must fail locally before any HTTP call.
            assert!(matches!(client.script_exists("0123456789abcdef0123456789abcdef", "../bad/name").await, Err(DeployError::Local(_))));
            assert!(matches!(client.script_exists("bad-account", "new-site").await, Err(DeployError::Local(_))));
            assert_eq!(hits.load(std::sync::atomic::Ordering::SeqCst), 0);

            assert_eq!(client.script_exists("0123456789abcdef0123456789abcdef", "new-site").await.unwrap(), false);
            assert_eq!(client.script_exists("0123456789abcdef0123456789abcdef", "live-site").await.unwrap(), true);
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
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let client = Client { http: &http, base: &base, bearer: secret };
            let err401 = client.script_exists("0123456789abcdef0123456789abcdef", "my-site").await.unwrap_err();
            assert_eq!(err401, DeployError::Expired);
            assert!(!err401.to_string().contains(secret));

            let err403 = client.script_exists("0123456789abcdef0123456789abcdef", "my-site").await.unwrap_err();
            assert_eq!(err403, DeployError::NoAccess);
            assert!(!err403.to_string().contains(secret));
        });
    }
}
