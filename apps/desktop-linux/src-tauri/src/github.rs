//! GitHub OAuth Device Flow (zero secret baked in app) + new-repo creation + Git Contents seed.

use serde::{Deserialize, Serialize};

/// Registered fine-grained Colorado Startups GitHub App (Device Flow, zero secret, zero classic OAuth scopes).
const DEFAULT_GITHUB_CLIENT_ID: &str = "Iv23li8FD2h9CKzkqx6l";
const DEFAULT_GITHUB_APP_INSTALL_URL: &str = "https://github.com/apps/colorado-startups-webseidon-app/installations/new";
pub const GITHUB_CLIENT_ID: &str = match option_env!("WEBSEIDON_GH_CLIENT_ID") {
    Some(v) if !v.is_empty() => v,
    _ => DEFAULT_GITHUB_CLIENT_ID,
};
pub const GITHUB_APP_INSTALL_URL: Option<&str> = option_env!("WEBSEIDON_GH_APP_INSTALL_URL");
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

pub fn validate_client_id(client_id: &str) -> Result<&str, String> {
    let trimmed = client_id.trim();
    if trimmed.is_empty()
        || trimmed.contains("PENDING")
        || !trimmed.starts_with("Iv")
        || trimmed.len() < 4
        || trimmed.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err(String::from("Webseidon requires a registered fine-grained GitHub App Client ID (Iv...)."));
    }
    Ok(trimmed)
}

pub async fn start_device_flow(http: &reqwest::Client, oauth_base: &str, client_id: &str) -> Result<DeviceCodeResponse, String> {
    let trimmed = validate_client_id(client_id)?;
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
    let trimmed = validate_client_id(client_id)?;
    let resp = http.post(format!("{oauth_base}/login/oauth/access_token"))
        .header("accept", "application/json")
        .form(&[
            ("client_id", trimmed),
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

#[derive(Deserialize)]
struct InstallationAccount {
    login: Option<String>,
    #[serde(rename = "type")]
    kind: Option<String>,
    description: Option<String>,
}

#[derive(Deserialize, Default)]
struct InstallationPermissions {
    administration: Option<String>,
}

#[derive(Deserialize)]
struct InstallationEntry {
    account: Option<InstallationAccount>,
    #[serde(default)]
    permissions: Option<InstallationPermissions>,
}

fn installation_can_create_repos(entry: &InstallationEntry) -> bool {
    match entry.permissions.as_ref().and_then(|p| p.administration.as_deref()) {
        Some(level) => level == "write",
        None => true,
    }
}

fn app_install_guidance(client_id: &str, install_url: Option<&str>, target: &str) -> String {
    if let Some(url) = install_url.map(str::trim).filter(|u| !u.is_empty() && (u.starts_with("https://") || u.starts_with("http://"))) {
        return format!("The configured GitHub App is not installed on {target}. Open {url} to install it there, then retry.");
    }
    if client_id.trim() == DEFAULT_GITHUB_CLIENT_ID {
        return format!("Colorado Startups Webseidon App is not installed on {target}. Open {DEFAULT_GITHUB_APP_INSTALL_URL} to install it there, then retry.");
    }
    format!(
        "The configured GitHub App ({}) is not installed on {target}. Install that GitHub App on {target} from GitHub Settings, then retry.",
        client_id.trim()
    )
}

async fn check_org_membership(http: &reqwest::Client, api_base: &str, gh_token: &str, org: &str) -> Option<bool> {
    #[derive(Deserialize)]
    struct OrgMembership {
        state: Option<String>,
    }
    let resp = http
        .get(format!("{api_base}/user/memberships/orgs/{org}"))
        .bearer_auth(gh_token)
        .header("user-agent", "webseidon-desktop/1.0.0")
        .header("accept", "application/vnd.github+json")
        .send()
        .await
        .ok()?;
    let status = resp.status().as_u16();
    if status == 200 {
        let parsed: OrgMembership = resp.json().await.ok()?;
        return Some(parsed.state.as_deref() == Some("active"));
    }
    if status == 404 {
        return Some(false);
    }
    None
}

#[derive(Deserialize)]
struct InstallationsPage {
    installations: Vec<InstallationEntry>,
}

async fn list_installations(http: &reqwest::Client, api_base: &str, gh_token: &str) -> Result<Vec<InstallationEntry>, String> {
    let mut all = Vec::new();
    for page in 1..=20 {
        let resp = http.get(format!("{api_base}/user/installations?per_page=100&page={page}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .send().await.map_err(|e| e.without_url().to_string())?;
        if !resp.status().is_success() {
            return Err(format!("GitHub installation lookup returned HTTP {}", resp.status().as_u16()));
        }
        let body: InstallationsPage = resp.json().await.map_err(|e| e.to_string())?;
        let full_page = body.installations.len() == 100;
        all.extend(body.installations);
        if !full_page {
            break;
        }
    }
    Ok(all)
}

async fn list_installation_orgs(http: &reqwest::Client, api_base: &str, gh_token: &str) -> Result<Vec<OrgEntry>, String> {
    let mut seen = std::collections::HashSet::new();
    let mut orgs = Vec::new();
    for entry in list_installations(http, api_base, gh_token).await? {
        if !installation_can_create_repos(&entry) {
            continue;
        }
        if let Some(acct) = entry.account
            && acct.kind.as_deref() == Some("Organization")
            && let Some(login) = acct.login.filter(|s| !s.is_empty())
            && seen.insert(login.clone())
        {
            if check_org_membership(http, api_base, gh_token, &login).await == Some(false) {
                continue;
            }
            orgs.push(OrgEntry { login, description: acct.description });
        }
    }
    Ok(orgs)
}

pub async fn list_orgs(http: &reqwest::Client, api_base: &str, gh_token: &str) -> Result<Vec<OrgEntry>, String> {
    if gh_token.starts_with("ghu_") {
        return list_installation_orgs(http, api_base, gh_token).await;
    }
    let mut all = Vec::new();
    for page in 1..=20 {
        let resp = http.get(format!("{api_base}/user/orgs?per_page=100&page={page}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .send().await.map_err(|e| e.without_url().to_string())?;
        if resp.status().as_u16() == 403 && page == 1 {
            return list_installation_orgs(http, api_base, gh_token).await;
        }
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
    if all.is_empty()
        && let Ok(installed) = list_installation_orgs(http, api_base, gh_token).await
        && !installed.is_empty()
    {
        return Ok(installed);
    }
    Ok(all)
}

async fn ensure_target_installation(http: &reqwest::Client, api_base: &str, gh_token: &str, owner_org: Option<&str>) -> Result<(), String> {
    if !gh_token.starts_with("ghu_") {
        return Ok(());
    }
    let target_org = owner_org.map(str::trim).filter(|s| !s.is_empty());
    let installs = list_installations(http, api_base, gh_token).await?;
    let matched = installs.into_iter().any(|entry| {
        if !installation_can_create_repos(&entry) {
            return false;
        }
        let Some(acct) = entry.account else { return false };
        match target_org {
            Some(org) => acct.kind.as_deref() == Some("Organization")
                && acct.login.as_deref().is_some_and(|l| l.eq_ignore_ascii_case(org)),
            None => acct.kind.as_deref() == Some("User"),
        }
    });
    if !matched {
        let target = target_org.unwrap_or("your Personal Account");
        return Err(app_install_guidance(GITHUB_CLIENT_ID, GITHUB_APP_INSTALL_URL, target));
    }
    Ok(())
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
    let clean_org = owner_org
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(validate_repo_name)
        .transpose()?;
    ensure_target_installation(http, api_base, gh_token, clean_org.as_deref()).await?;
    let endpoint = match clean_org.as_deref() {
        Some(clean_org) => format!("{api_base}/orgs/{clean_org}/repos"),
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
        let code = create.status().as_u16();
        if matches!(code, 403 | 404) {
            return Err(match clean_org.as_deref() {
                Some(org) => format!(
                    "GitHub denied repository creation in {org} (HTTP {code}). Confirm you are an active organization member allowed to create repositories and that the GitHub App is installed on {org} with Administration, Contents, and Workflows write access."
                ),
                None => format!(
                    "GitHub denied personal repository creation (HTTP {code}). Confirm the GitHub App is installed on your Personal Account with Administration, Contents, and Workflows write access."
                ),
            });
        }
        return Err(format!("GitHub repo creation returned HTTP {code}"));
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
            assert!(validate_client_id("Iv").is_err());
            assert!(validate_client_id("Iv23 bad").is_err());
            assert!(validate_client_id("Iv23\u{00A0}abc").is_err());
            assert!(poll_device_token(&http, &format!("http://127.0.0.1:{port}"), "Ov23liBZxlSZyL2TjTs2", "dev1").await.is_err());

            let default_msg = app_install_guidance(DEFAULT_GITHUB_CLIENT_ID, None, "your Personal Account");
            assert!(default_msg.contains(DEFAULT_GITHUB_APP_INSTALL_URL));
            let custom_msg = app_install_guidance("Iv23CustomApp123", None, "acme");
            assert!(!custom_msg.contains(DEFAULT_GITHUB_APP_INSTALL_URL));
            assert!(custom_msg.contains("Iv23CustomApp123"));
            let custom_url_msg = app_install_guidance("Iv23CustomApp123", Some("https://github.com/apps/staging-app/installations/new"), "acme");
            assert!(custom_url_msg.contains("https://github.com/apps/staging-app/installations/new"));
            assert!(!custom_url_msg.contains(DEFAULT_GITHUB_APP_INSTALL_URL));
        });
    }

    #[test]
    fn ghu_tokens_use_user_installations_for_orgs_and_guard_repo_creation() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                loop {
                    let Ok((mut sock, _)) = listener.accept().await else { break };
                    let mut buf = [0u8; 4096];
                    let n = sock.read(&mut buf).await.unwrap();
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let (status, body) = if req.starts_with("GET /user/installations") {
                        (
                            "200 OK",
                            r#"{"total_count":4,"installations":[{"account":{"login":"colorado-startups","type":"Organization","description":"Startup community"},"permissions":{"administration":"write"}},{"account":{"login":"outside-org","type":"Organization","description":"Collaborator only"},"permissions":{"administration":"write"}},{"account":{"login":"readonly-org","type":"Organization","description":"Read only"},"permissions":{"administration":"read"}},{"account":{"login":"unverified-org","type":"Organization","description":"Members hidden"},"permissions":{"administration":"write"}}]}"#,
                        )
                    } else if req.starts_with("GET /user/memberships/orgs/colorado-startups") {
                        ("200 OK", r#"{"state":"active"}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/outside-org") {
                        ("404 Not Found", r#"{"message":"Not Found"}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/unverified-org") {
                        ("403 Forbidden", r#"{"message":"Resource not accessible"}"#)
                    } else {
                        panic!("Unexpected request: {req}");
                    };
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let orgs = list_orgs(&http, &format!("http://127.0.0.1:{port}"), "ghu_test_token").await.unwrap();
            assert_eq!(orgs.len(), 2);
            assert_eq!(orgs[0].login, "colorado-startups");
            assert_eq!(orgs[1].login, "unverified-org");

            let err = create_and_seed_repo(&http, &format!("http://127.0.0.1:{port}"), "ghu_test_token", "my-site", false, "startup", "https://my-site.workers.dev", None)
                .await
                .unwrap_err();
            assert!(err.contains("https://github.com/apps/colorado-startups-webseidon-app/installations/new"), "unexpected err: {err}");
        });
    }

    #[test]
    fn non_ghu_org_fallbacks_user_install_and_actionable_403() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let call = std::sync::Arc::new(std::sync::atomic::AtomicUsize::new(0));
            let call_srv = call.clone();
            tokio::spawn(async move {
                loop {
                    let Ok((mut sock, _)) = listener.accept().await else { break };
                    let mut buf = [0u8; 4096];
                    let n = sock.read(&mut buf).await.unwrap();
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let step = call_srv.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                    let (status, body) = if req.starts_with("GET /user/orgs") && step == 0 {
                        ("403 Forbidden", r#"{"message":"Forbidden"}"#)
                    } else if req.starts_with("GET /user/orgs") {
                        ("200 OK", r#"[]"#)
                    } else if req.starts_with("GET /user/installations") {
                        ("200 OK", r#"{"total_count":2,"installations":[{"account":{"login":"alice","type":"User","description":null},"permissions":{"administration":"write"}},{"account":{"login":"acme-org","type":"Organization","description":"Acme"},"permissions":{"administration":"write"}}]}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/acme-org") {
                        ("200 OK", r#"{"state":"active"}"#)
                    } else if req.starts_with("POST /orgs/acme-org/repos") {
                        ("403 Forbidden", r#"{"message":"Must have admin rights"}"#)
                    } else {
                        panic!("Unexpected request ({step}): {req}");
                    };
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let orgs_from_403 = list_orgs(&http, &format!("http://127.0.0.1:{port}"), "tok_fine").await.unwrap();
            assert_eq!(orgs_from_403.len(), 1);
            assert_eq!(orgs_from_403[0].login, "acme-org");

            let orgs_from_empty = list_orgs(&http, &format!("http://127.0.0.1:{port}"), "tok_fine").await.unwrap();
            assert_eq!(orgs_from_empty.len(), 1);
            assert_eq!(orgs_from_empty[0].login, "acme-org");

            assert!(ensure_target_installation(&http, &format!("http://127.0.0.1:{port}"), "ghu_tok", None).await.is_ok());
            assert!(ensure_target_installation(&http, &format!("http://127.0.0.1:{port}"), "ghu_tok", Some("missing-org")).await.is_err());

            let create_err = create_and_seed_repo(&http, &format!("http://127.0.0.1:{port}"), "ghu_tok", "my-site", false, "startup", "https://my-site.workers.dev", Some("acme-org"))
                .await
                .unwrap_err();
            assert!(create_err.contains("active organization member"), "unexpected create_err: {create_err}");
            assert!(create_err.contains("Administration, Contents, and Workflows write access"), "unexpected create_err: {create_err}");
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
