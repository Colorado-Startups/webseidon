//! GitHub OAuth Device Flow (zero secret baked in app) + new-repo creation + Git Contents seed.

use serde::{Deserialize, Serialize};

/// Registered fine-grained Colorado Startups GitHub App (Device Flow, zero secret, zero classic OAuth scopes).
pub const GITHUB_CLIENT_ID: &str = match option_env!("WEBSEIDON_GH_CLIENT_ID") {
    Some(v) if !v.is_empty() => v,
    _ => "Iv23li8FD2h9CKzkqx6l",
};
pub const GITHUB_API: &str = "https://api.github.com";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceCodeResponse {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum DevicePollResult {
    Pending { interval: u64 },
    Complete { login: String },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OrgEntry {
    pub login: String,
    pub description: Option<String>,
}

pub fn validate_repo_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim().to_ascii_lowercase();
    if trimmed.is_empty() || trimmed.len() > 63 || !trimmed.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') || trimmed.starts_with('-') || trimmed.ends_with('-') {
        return Err(String::from("Repository name must use lowercase letters, digits, or hyphens"));
    }
    Ok(trimmed)
}

/// Normalize and quote a GitHub default branch name as a literal YAML/Actions push filter.
pub fn format_workflow_branch_filter(branch: &str) -> String {
    let trimmed = branch.trim();
    if trimmed.is_empty()
        || trimmed.len() > 255
        || trimmed.contains("..")
        || trimmed.contains("//")
        || trimmed.starts_with('/')
        || trimmed.ends_with('/')
        || trimmed.starts_with('.')
        || trimmed.ends_with('.')
        || trimmed.chars().any(|c| c.is_control() || matches!(c, ' ' | '~' | '^' | ':'))
    {
        return String::from("\"main\"");
    }
    let mut escaped = String::with_capacity(trimmed.len());
    for ch in trimmed.chars() {
        if matches!(ch, '\\' | '*' | '?' | '+' | '[' | ']' | '!') {
            escaped.push('\\');
        }
        escaped.push(ch);
    }
    serde_json::to_string(&escaped).unwrap_or_else(|_| String::from("\"main\""))
}

pub fn build_seed_files(repo_name: &str, site_class: &str, workers_url: &str, default_branch: &str) -> Vec<(String, String)> {
    let harbor = serde_json::json!({
        "schemaVersion": 2,
        "character": "Webseidon",
        "siteClass": site_class,
        "siteName": repo_name,
        "workersUrl": workers_url,
        "expressMode": false,
        "voyagePct": 40,
        "completedNodes": ["node-ai", "node-github"],
        "clearedBosses": [],
        "completedAdventureSteps": [],
        "telemetry": {},
        "hullShields": 0,
        "tier": "tidepool",
        "xp": 0,
        "adventureXp": 0,
        "weeklyStreak": 1,
        "graceWeeksUsed": 0
    });

    let wrangler = format!(
        "{{\n  \"name\": \"{}\",\n  \"main\": \"./src/worker.mjs\",\n  \"compatibility_date\": \"2026-12-01\",\n  \"assets\": {{\n    \"directory\": \"./dist\",\n    \"binding\": \"ASSETS\",\n    \"run_worker_first\": [\"/mcp\", \"/api/*\"]\n  }},\n  \"observability\": {{ \"enabled\": true, \"traces\": {{ \"enabled\": true }} }}\n}}\n",
        repo_name
    );

    let copilot_md = format!(
        "# Website Copilot Instructions ({})\n\n- Host: Cloudflare Workers + Static Assets (`$0` No-Card Free Tier)\n- Remote MCP Endpoint: `{}/mcp`\n- Design Floor: Light-only ground (`#FFFFFF`, `#EBF5FE`), State Blue ink `#001970`, zero black gradients\n- Keep `assets.run_worker_first` scoped to `[\"/mcp\", \"/api/*\"]`\n",
        repo_name,
        workers_url.trim_end_matches('/')
    );

    let index_html = format!(
        "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n  <title>{}</title>\n</head>\n<body>\n  <main>\n    <h1>{}</h1>\n    <p>Scaffolded by Webseidon for Cloudflare Free Workers with Remote /mcp.</p>\n  </main>\n</body>\n</html>\n",
        repo_name,
        repo_name
    );
    let headers = "/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'\n";
    let worker_mjs = crate::build_starter_worker_js(repo_name);
    let branch = format_workflow_branch_filter(default_branch);
    let deploy_yml = format!(
        "name: deploy\non:\n  push:\n    branches: [{branch}]\n  pull_request:\npermissions:\n  contents: read\nconcurrency:\n  group: deploy-${{{{ github.ref }}}}\n  cancel-in-progress: true\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1\n      - uses: cloudflare/wrangler-action@953926a2e2182532811c01a25e53647d93bf07c0\n        with:\n          wranglerVersion: \"4.169.0\"\n          command: deploy --dry-run\n"
    );

    vec![
        (String::from(".webseidon/harbor.json"), serde_json::to_string_pretty(&harbor).unwrap() + "\n"),
        (String::from("wrangler.jsonc"), wrangler),
        (String::from("src/worker.mjs"), worker_mjs),
        (String::from("dist/index.html"), index_html),
        (String::from("dist/_headers"), headers.to_owned()),
        (String::from(".github/copilot-instructions.md"), copilot_md),
        (String::from(".github/workflows/deploy.yml"), deploy_yml),
    ]
}

pub async fn start_device_flow(http: &reqwest::Client, oauth_base: &str, client_id: &str) -> Result<DeviceCodeResponse, String> {
    let trimmed = client_id.trim();
    if trimmed.is_empty() || trimmed.contains("PENDING") || !trimmed.starts_with("Iv") {
        return Err(String::from("Webseidon requires a registered fine-grained GitHub App Client ID (Iv...)."));
    }
    let resp = http.post(format!("{oauth_base}/login/device/code"))
        .header("accept", "application/json")
        .form(&[("client_id", trimmed)])
        .send().await.map_err(|e| e.without_url().to_string())?;
    if !resp.status().is_success() {
        return Err(format!("GitHub Device Flow start returned HTTP {}", resp.status().as_u16()));
    }
    resp.json::<DeviceCodeResponse>().await.map_err(|e| e.to_string())
}

pub async fn poll_device_token(http: &reqwest::Client, oauth_base: &str, client_id: &str, device_code: &str) -> Result<(Option<String>, u64), String> {
    #[derive(Deserialize)]
    struct Resp {
        access_token: Option<String>,
        error: Option<String>,
        interval: Option<u64>,
    }
    let resp = http.post(format!("{oauth_base}/login/oauth/access_token"))
        .header("accept", "application/json")
        .form(&[
            ("client_id", client_id),
            ("device_code", device_code),
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
        ])
        .send().await.map_err(|e| e.without_url().to_string())?;
    if !resp.status().is_success() {
        return Err(format!("GitHub Device Flow poll returned HTTP {}", resp.status().as_u16()));
    }
    let parsed: Resp = resp.json().await.map_err(|e| e.to_string())?;
    if let Some(tok) = parsed.access_token {
        return Ok((Some(tok), 0));
    }
    match parsed.error.as_deref() {
        Some("authorization_pending") | Some("slow_down") => Ok((None, parsed.interval.unwrap_or(5))),
        Some(other) => Err(format!("GitHub sign-in stopped: {other}")),
        None => Err(String::from("GitHub Device Flow returned empty response")),
    }
}

pub async fn list_orgs(http: &reqwest::Client, api_base: &str, gh_token: &str) -> Result<Vec<OrgEntry>, String> {
    let mut all = Vec::new();
    for page in 1..=20 {
        let resp = http.get(format!("{api_base}/user/orgs?per_page=100&page={page}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .send().await.map_err(|e| e.without_url().to_string())?;
        if !resp.status().is_success() {
            return Err(format!("GitHub org lookup returned HTTP {}", resp.status().as_u16()));
        }
        let batch = resp.json::<Vec<OrgEntry>>().await.map_err(|e| e.to_string())?;
        let full_page = batch.len() == 100;
        all.extend(batch);
        if !full_page {
            break;
        }
    }
    Ok(all)
}

pub async fn create_and_seed_repo(
    http: &reqwest::Client,
    api_base: &str,
    gh_token: &str,
    repo_name: &str,
    private_repo: bool,
    site_class: &str,
    workers_url: &str,
    owner_org: Option<&str>,
) -> Result<String, String> {
    use base64::Engine as _;
    let clean_name = validate_repo_name(repo_name)?;
    let endpoint = match owner_org.map(str::trim).filter(|s| !s.is_empty()) {
        Some(org) => {
            let clean_org = validate_repo_name(org)?;
            format!("{api_base}/orgs/{clean_org}/repos")
        }
        None => format!("{api_base}/user/repos"),
    };
    let create = http.post(endpoint)
        .bearer_auth(gh_token)
        .header("user-agent", "webseidon-desktop/1.0.0")
        .header("accept", "application/vnd.github+json")
        .json(&serde_json::json!({
            "name": clean_name,
            "private": private_repo,
            "auto_init": true,
            "description": "Website scaffolded with Webseidon on Cloudflare Free Workers"
        }))
        .send().await.map_err(|e| e.without_url().to_string())?;
    if !create.status().is_success() {
        return Err(format!("GitHub repo creation returned HTTP {}", create.status().as_u16()));
    }
    let info: serde_json::Value = create.json().await.map_err(|e| e.to_string())?;
    let full_name = info["full_name"].as_str().ok_or_else(|| String::from("Missing repo full_name"))?.to_owned();
    let html_url = info["html_url"].as_str().unwrap_or("").to_owned();
    let default_branch = info["default_branch"].as_str().unwrap_or("main");

    for (path, content) in build_seed_files(&clean_name, site_class, workers_url, default_branch) {
        let encoded = base64::engine::general_purpose::STANDARD.encode(content.as_bytes());
        let put = http.put(format!("{api_base}/repos/{full_name}/contents/{path}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .json(&serde_json::json!({
                "message": format!("feat: add Webseidon seed file {path}"),
                "content": encoded
            }))
            .send().await.map_err(|e| e.without_url().to_string())?;
        if !put.status().is_success() {
            return Err(format!("Failed seeding {path}: HTTP {}", put.status().as_u16()));
        }
    }
    Ok(if html_url.is_empty() { format!("https://github.com/{full_name}") } else { html_url })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;
    use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener};

    #[test]
    fn repo_name_and_seed_files_are_strict_and_scoped() {
        assert_eq!(validate_repo_name("My-Site-1").unwrap(), "my-site-1");
        assert!(validate_repo_name(&"a".repeat(63)).is_ok());
        assert!(validate_repo_name(&"a".repeat(64)).is_err());
        assert!(validate_repo_name("-bad").is_err());
        assert!(validate_repo_name("bad/name").is_err());

        let seeds = build_seed_files("my-site", "startup", "https://my-site.workers.dev", "trunk");
        let deploy = &seeds.iter().find(|(p, _)| p == ".github/workflows/deploy.yml").unwrap().1;
        assert!(deploy.contains("branches: [\"trunk\"]"));
        assert!(deploy.contains("group: deploy-${{ github.ref }}"));
        for edge in ["1.0", "null", "release/été"] {
            let edge_seeds = build_seed_files("my-site", "startup", "https://my-site.workers.dev", edge);
            let edge_deploy = &edge_seeds.iter().find(|(p, _)| p == ".github/workflows/deploy.yml").unwrap().1;
            assert!(edge_deploy.contains(&format!("branches: [\"{edge}\"]")), "missing quoted {edge}: {edge_deploy}");
        }
        let unsafe_seeds = build_seed_files("my-site", "startup", "https://my-site.workers.dev", "main\nevil");
        assert!(unsafe_seeds.iter().find(|(p, _)| p == ".github/workflows/deploy.yml").unwrap().1.contains("branches: [\"main\"]"));
        let harbor: serde_json::Value = serde_json::from_str(&seeds.iter().find(|(p, _)| p == ".webseidon/harbor.json").unwrap().1).unwrap();
        assert_eq!(harbor["schemaVersion"], 2);
        assert_eq!(harbor["completedNodes"], serde_json::json!(["node-ai", "node-github"]));
        let wrangler = &seeds.iter().find(|(p, _)| p == "wrangler.jsonc").unwrap().1;
        assert!(wrangler.contains("[\"/mcp\", \"/api/*\"]"));
        assert!(!wrangler.contains("r2_buckets"));
        assert!(!wrangler.contains("\u{2014}"));
        let copilot = &seeds.iter().find(|(p, _)| p == ".github/copilot-instructions.md").unwrap().1;
        assert!(copilot.contains("https://my-site.workers.dev/mcp"));
    }

    #[test]
    fn device_flow_uses_fine_grained_app_without_classic_scopes() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let (tx, rx) = tokio::sync::oneshot::channel();
            tokio::spawn(async move {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 4096];
                let n = sock.read(&mut buf).await.unwrap();
                let req = String::from_utf8_lossy(&buf[..n]).into_owned();
                let _ = tx.send(req);
                let body = r#"{"device_code":"dev1","user_code":"ABCD-1234","verification_uri":"https://github.com/login/device","expires_in":900,"interval":5}"#;
                let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                sock.write_all(resp.as_bytes()).await.unwrap();
            });
            let http = reqwest::Client::new();
            let res = start_device_flow(&http, &format!("http://127.0.0.1:{port}"), GITHUB_CLIENT_ID).await.unwrap();
            assert_eq!(res.user_code, "ABCD-1234");
            let req = rx.await.unwrap();
            assert!(!req.contains("scope="), "Fine-grained GitHub App must not request classic OAuth scopes: {req}");
            assert!(!req.contains("public_repo"), "Must not request classic public_repo scope: {req}");
            assert!(req.contains("Iv23li8FD2h9CKzkqx6l") || req.contains(GITHUB_CLIENT_ID));
            assert!(start_device_flow(&http, &format!("http://127.0.0.1:{port}"), "Ov23liBZxlSZyL2TjTs2").await.is_err());
            assert!(start_device_flow(&http, &format!("http://127.0.0.1:{port}"), "WEBSEIDON_GH_CLIENT_ID_PENDING").await.is_err());
        });
    }

    #[test]
    fn orgs_and_org_repo_creation_use_validated_endpoints() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let http = reqwest::Client::new();
            assert!(create_and_seed_repo(&http, "http://127.0.0.1:9", "tok", "site", false, "startup", "https://x.workers.dev", Some("bad/org")).await.is_err());

            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 2048];
                let _ = sock.read(&mut buf).await.unwrap();
                let body = r#"[{"login":"colorado-startups","description":"Startup community"}]"#;
                let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                sock.write_all(resp.as_bytes()).await.unwrap();
            });
            let orgs = list_orgs(&http, &format!("http://127.0.0.1:{port}"), "tok").await.unwrap();
            assert_eq!(orgs.len(), 1);
            assert_eq!(orgs[0].login, "colorado-startups");

            let seed = build_seed_files("my-harbor", "startup", "https://my-harbor.workers.dev", "main");
            assert!(seed.iter().any(|(p, _)| p == "src/worker.mjs"));
            assert!(seed.iter().any(|(p, _)| p == "dist/index.html"));
            assert!(seed.iter().any(|(p, _)| p == "wrangler.jsonc"));
        });
    }
}
