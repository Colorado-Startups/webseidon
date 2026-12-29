//! GitHub App Device Flow (RFC 8628, zero secret baked in app), least-privilege installation
//! permission inspection, and new-repo creation + seed without workflow generation.
//! Delegates device-code state, token zero-exposure, org listing, and validation to
//! `character_kit_core::github`.

use base64::Engine as _;
use character_kit_core::{cloudflare::scrub, github as core_gh};
use serde::{Deserialize, Serialize};

pub use character_kit_core::github::API_BASE as GITHUB_API;

/// Registered fine-grained Colorado Startups GitHub App (Device Flow, zero secret, zero classic OAuth scopes).
const DEFAULT_GITHUB_CLIENT_ID: &str = "Iv23li8FD2h9CKzkqx6l";
const DEFAULT_GITHUB_APP_INSTALL_URL: &str = "https://github.com/apps/colorado-startups-webseidon-app/installations/new";

pub fn github_client_id() -> &'static str {
    option_env!("WEBSEIDON_GH_CLIENT_ID")
        .filter(|v| !v.trim().is_empty())
        .unwrap_or(DEFAULT_GITHUB_CLIENT_ID)
}

pub const GITHUB_APP_INSTALL_URL: Option<&str> = option_env!("WEBSEIDON_GH_APP_INSTALL_URL");

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InstallationPermissionReport {
    pub target: String,
    pub installed: bool,
    pub administration_write: bool,
    pub contents_write: bool,
    pub workflows_write: bool,
    pub active_org_member: Option<bool>,
    pub can_create_and_seed_repo: bool,
    pub can_write_workflows: bool,
    pub guidance: Option<String>,
}

pub fn validate_repo_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim().to_ascii_lowercase();
    core_gh::validate_repo_name(&trimmed).map_err(|e| e.to_string())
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

fn seed_worker_mjs(repo_name: &str) -> String {
    let clean = crate::cloudflare::validate_script_name(repo_name)
        .unwrap_or_else(|_| String::from("webseidon-site"));
    format!(
        "const TOOLS = [
  {{ name: 'get_site_info', description: 'Return deployed Webseidon site name, live /mcp endpoint, and static edge config', inputSchema: {{ type: 'object', properties: {{}} }} }},
  {{ name: 'audit_harbor', description: 'Evaluate Harbor state and boss readiness for the deployed site', inputSchema: {{ type: 'object', properties: {{ completedNodes: {{ type: 'array', items: {{ type: 'string' }}, description: 'Completed Voyage node IDs from .webseidon/harbor.json' }}, clearedBosses: {{ type: 'array', items: {{ type: 'string' }}, description: 'Cleared Boss Audit IDs from .webseidon/harbor.json' }} }} }} }},
  {{ name: 'suggest_next_node', description: 'Recommend the next Voyage, Adventure, or Boss step', inputSchema: {{ type: 'object', properties: {{ completedNodes: {{ type: 'array', items: {{ type: 'string' }}, description: 'Completed Voyage node IDs from .webseidon/harbor.json' }} }} }} }},
  {{ name: 'get_preview_url', description: 'Build a Cloudflare Workers preview URL and audit checklist', inputSchema: {{ type: 'object', properties: {{ branch: {{ type: 'string' }} }} }} }}
];
function json(data, status = 200, extra = {{}}) {{
  return new Response(JSON.stringify(data), {{ status, headers: {{ 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...extra }} }});
}}
function isPlainObject(v) {{ return v !== null && typeof v === 'object' && !Array.isArray(v); }}
function dispatchRpc(rpc, origin) {{
  const id = isPlainObject(rpc) ? (rpc.id ?? null) : null;
  if (!isPlainObject(rpc) || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {{
    return {{ jsonrpc: '2.0', id, error: {{ code: -32600, message: 'Invalid Request' }} }};
  }}
  if (rpc.method === 'initialize') {{
    return {{ jsonrpc: '2.0', id, result: {{ protocolVersion: '2025-03-26', serverInfo: {{ name: 'webseidon-mcp', version: '1.0.0' }}, capabilities: {{ tools: {{}} }} }} }};
  }}
  if (rpc.method === 'ping') return {{ jsonrpc: '2.0', id, result: {{}} }};
  if (rpc.method === 'notifications/initialized') return null;
  if (rpc.method === 'tools/list') return {{ jsonrpc: '2.0', id, result: {{ tools: TOOLS }} }};
  if (rpc.method === 'tools/call') {{
    if (!isPlainObject(rpc.params) || typeof rpc.params.name !== 'string') {{
      return {{ jsonrpc: '2.0', id, error: {{ code: -32602, message: 'Invalid params' }} }};
    }}
    if (rpc.params.arguments !== undefined && !isPlainObject(rpc.params.arguments)) {{
      return {{ jsonrpc: '2.0', id, error: {{ code: -32602, message: 'Tool arguments must be an object' }} }};
    }}
    const base = {{ site: '{clean}', mcpUrl: `${{origin}}/mcp`, character: 'Webseidon', edge: 'cloudflare-free-workers', scopedWorker: true }};
    if (rpc.params.name === 'get_site_info') {{
      return {{ jsonrpc: '2.0', id, result: {{ content: [{{ type: 'text', text: JSON.stringify(base) }}] }} }};
    }}
    if (rpc.params.name === 'audit_harbor') {{
      const args = rpc.params.arguments || {{}};
      const nodes = Array.isArray(args.completedNodes) ? args.completedNodes : null;
      const bosses = Array.isArray(args.clearedBosses) ? args.clearedBosses : null;
      const audit = nodes || bosses
        ? {{
            ...base,
            snapshotSource: 'arguments',
            completedNodesCount: nodes ? nodes.length : 0,
            clearedBossesCount: bosses ? bosses.length : 0,
            checks: ['zero-secrets', 'strict-csp', 'scoped-run-worker-first', 'llms-txt-and-mcp'],
          }}
        : {{
            ...base,
            snapshotSource: 'none',
            available: false,
            note: 'No .webseidon/harbor.json snapshot supplied in arguments; pass completedNodes or clearedBosses to score.',
            checks: ['zero-secrets', 'strict-csp', 'scoped-run-worker-first', 'llms-txt-and-mcp'],
          }};
      return {{ jsonrpc: '2.0', id, result: {{ content: [{{ type: 'text', text: JSON.stringify(audit) }}] }} }};
    }}
    if (rpc.params.name === 'suggest_next_node') {{
      const args = rpc.params.arguments || {{}};
      if (!Array.isArray(args.completedNodes)) {{
        return {{
          jsonrpc: '2.0',
          id,
          result: {{
            content: [{{
              type: 'text',
              text: JSON.stringify({{
                ...base,
                snapshotSource: 'none',
                available: false,
                nextNode: null,
                note: 'No .webseidon/harbor.json completedNodes supplied in arguments; pass completedNodes to recommend the next node.',
              }}),
            }}],
          }},
        }};
      }}
      const nodes = new Set(args.completedNodes);
      const order = [
        {{ id: 'node-ai', title: 'Pair AI Desktop' }},
        {{ id: 'node-github', title: 'GitHub Forge' }},
        {{ id: 'node-cloudflare', title: 'Cloudflare Harbor' }},
        {{ id: 'node-live', title: 'Harbor Live & Sync' }},
        {{ id: 'node-adventures', title: 'Unlock 8 Adventures' }},
      ];
      const next = order.find((n) => !nodes.has(n.id)) || null;
      return {{ jsonrpc: '2.0', id, result: {{ content: [{{ type: 'text', text: JSON.stringify({{ ...base, snapshotSource: 'arguments', available: true, nextNode: next }}) }}] }} }};
    }}
    if (rpc.params.name === 'get_preview_url') {{
      const branch = typeof rpc.params.arguments?.branch === 'string' && rpc.params.arguments.branch.trim() ? rpc.params.arguments.branch.trim() : 'preview';
      return {{
        jsonrpc: '2.0',
        id,
        result: {{
          content: [{{
            type: 'text',
            text: JSON.stringify({{
              ...base,
              branch,
              previewsEnabled: false,
              previewUrl: null,
              note: 'Branch preview URLs are disabled on starter Direct Upload Workers; enable preview URLs or PR previews to generate per-branch origins.',
              checklist: ['Pause motion control', 'Colorado Light #001970 contrast', '/llms.txt + /mcp reachable', 'Strict SHA-256 CSP'],
            }}),
          }}],
        }},
      }};
    }}
    return {{ jsonrpc: '2.0', id, error: {{ code: -32601, message: `Unknown tool: ${{rpc.params.name}}` }} }};
  }}
  return {{ jsonrpc: '2.0', id, error: {{ code: -32601, message: 'Method not found' }} }};
}}
export default {{
  async fetch(req, env) {{
    const u = new URL(req.url);
    if (u.pathname === '/api/health' && req.method === 'GET') return json({{ ok: true, site: '{clean}', character: 'Webseidon' }});
    if (u.pathname === '/api/mcp' && req.method === 'GET') return json({{ protocol: 'mcp-streamable-http', endpoint: '/mcp', tools: TOOLS.map(t => t.name) }});
    if (u.pathname === '/mcp') {{
      if (req.method === 'OPTIONS') return new Response(null, {{ status: 204, headers: {{ allow: 'POST, OPTIONS' }} }});
      if (req.method !== 'POST') return json({{ error: 'Method not allowed; use POST /mcp' }}, 405, {{ allow: 'POST, OPTIONS' }} );
      let rpc;
      try {{ rpc = await req.json(); }} catch {{ return json({{ jsonrpc: '2.0', id: null, error: {{ code: -32700, message: 'Parse error' }} }}, 400); }}
      if (Array.isArray(rpc)) {{
        if (rpc.length === 0) return json({{ jsonrpc: '2.0', id: null, error: {{ code: -32600, message: 'Invalid Request' }} }}, 400);
        const out = rpc.map((item) => dispatchRpc(item, u.origin)).filter((res) => res !== null);
        return out.length ? json(out) : new Response(null, {{ status: 202 }});
      }}
      const res = dispatchRpc(rpc, u.origin);
      if (res === null) return new Response(null, {{ status: 202 }});
      const status = res.error ? (res.error.code === -32601 ? 404 : 400) : 200;
      return json(res, status);
    }}
    return env.ASSETS.fetch(req);
  }}
}};"
    )
}

fn encode_branch_ref_path(branch: &str) -> String {
    branch
        .split('/')
        .map(|seg| {
            let mut out = String::with_capacity(seg.len());
            for b in seg.bytes() {
                if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'.' | b'_' | b'~') {
                    out.push(b as char);
                } else {
                    use std::fmt::Write as _;
                    let _ = write!(&mut out, "%{b:02X}");
                }
            }
            out
        })
        .collect::<Vec<_>>()
        .join("/")
}

/// Verifies that `owner/repo` branch `branch` currently points strictly at commit `expected_sha`.
/// Fails closed on invalid inputs, HTTP errors, missing refs, non-commit refs, or mismatched SHAs.
pub async fn verify_branch_head(
    http: &reqwest::Client,
    api_base: &str,
    gh_token: &str,
    owner: &str,
    repo: &str,
    branch: &str,
    expected_sha: &str,
) -> Result<(), String> {
    let clean_owner = core_gh::validate_org_name(owner).map_err(|e| e.to_string())?;
    let clean_repo = core_gh::validate_repo_name(repo).map_err(|e| e.to_string())?;
    let clean_branch = core_gh::validate_branch_name(branch).map_err(|e| e.to_string())?;
    let clean_sha = crate::artifact::validate_commit_sha(expected_sha)?;
    let encoded_branch = encode_branch_ref_path(&clean_branch);
    let url = format!(
        "{}/repos/{clean_owner}/{clean_repo}/git/ref/heads/{encoded_branch}",
        api_base.trim_end_matches('/')
    );
    let resp = http
        .get(url)
        .bearer_auth(gh_token)
        .header("user-agent", "webseidon-desktop/1.0.0")
        .header("accept", "application/vnd.github+json")
        .header("x-github-api-version", "2022-11-28")
        .send()
        .await
        .map_err(|e| scrub(&e.without_url().to_string(), gh_token))?;
    let status = resp.status().as_u16();
    if status == 401 {
        return Err(String::from("GitHub session expired or revoked (HTTP 401); reconnect GitHub."));
    }
    if !resp.status().is_success() {
        return Err(format!(
            "Failed verifying {clean_owner}/{clean_repo} branch '{clean_branch}' HEAD (HTTP {status})"
        ));
    }
    let text = resp.text().await.map_err(|e| scrub(&e.to_string(), gh_token))?;
    let parsed: serde_json::Value = serde_json::from_str(&text)
        .map_err(|e| scrub(&format!("Unreadable GitHub ref response: {e}"), gh_token))?;
    if parsed["object"]["type"].as_str() != Some("commit") {
        return Err(format!(
            "Branch '{clean_branch}' ref does not point to a commit object"
        ));
    }
    let actual_sha = parsed["object"]["sha"]
        .as_str()
        .ok_or_else(|| String::from("GitHub ref response missing object.sha"))?;
    let clean_actual = crate::artifact::validate_commit_sha(actual_sha)?;
    if clean_actual != clean_sha {
        return Err(format!(
            "Stale source commit: {clean_owner}/{clean_repo}@{clean_branch} is at {clean_actual}, expected {clean_sha}. Rebuild and repack the artifact from HEAD."
        ));
    }
    Ok(())
}

/// Builds seed files without generating `.github/workflows/*` before build-permission proof (A1-02 / Issue #86).
pub fn build_seed_files(repo_name: &str, site_class: &str, workers_url: &str) -> Vec<(String, String)> {
    let harbor = serde_json::json!({
        "schemaVersion": 2,
        "character": "Webseidon",
        "siteClass": site_class,
        "siteName": repo_name,
        "workersUrl": workers_url,
        "expressMode": false,
        "voyagePct": 0,
        "completedNodes": [],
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
    let worker_mjs = seed_worker_mjs(repo_name);

    vec![
        (String::from(".webseidon/harbor.json"), serde_json::to_string_pretty(&harbor).unwrap() + "\n"),
        (String::from("wrangler.jsonc"), wrangler),
        (String::from("src/worker.mjs"), worker_mjs),
        (String::from("dist/index.html"), index_html),
        (String::from("dist/_headers"), headers.to_owned()),
        (String::from(".github/copilot-instructions.md"), copilot_md),
    ]
}

#[derive(Deserialize)]
struct InstallationAccount {
    login: Option<String>,
    #[serde(rename = "type")]
    kind: Option<String>,
}

#[derive(Deserialize, Default)]
struct InstallationPermissions {
    administration: Option<String>,
    contents: Option<String>,
    workflows: Option<String>,
}

#[derive(Deserialize)]
struct InstallationEntry {
    account: Option<InstallationAccount>,
    #[serde(default)]
    permissions: Option<InstallationPermissions>,
}

#[derive(Deserialize)]
struct InstallationsPage {
    installations: Vec<InstallationEntry>,
}

fn app_install_guidance(client_id: &str, install_url: Option<&str>, target: &str) -> String {
    if let Some(url) = install_url
        .map(str::trim)
        .filter(|u| !u.is_empty() && (u.starts_with("https://") || u.starts_with("http://")))
    {
        return format!(
            "The configured GitHub App lacks required write permissions on {target}. Open {url} to review/install it with Administration and Contents write access, then retry."
        );
    }
    if client_id.trim() == DEFAULT_GITHUB_CLIENT_ID {
        return format!(
            "Colorado Startups Webseidon App lacks required write permissions on {target}. Open {DEFAULT_GITHUB_APP_INSTALL_URL} to review/install it with Administration and Contents write access, then retry."
        );
    }
    format!(
        "The configured GitHub App ({}) lacks required write permissions on {target}. Install or update that GitHub App on {target} with Administration and Contents write access from GitHub Settings, then retry.",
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

async fn list_installations(http: &reqwest::Client, api_base: &str, gh_token: &str) -> Result<Vec<InstallationEntry>, String> {
    let mut all = Vec::new();
    for page in 1..=20 {
        let resp = http
            .get(format!("{api_base}/user/installations?per_page=100&page={page}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .send()
            .await
            .map_err(|e| scrub(&e.without_url().to_string(), gh_token))?;
        let status = resp.status().as_u16();
        if status == 401 {
            return Err(String::from("GitHub session expired or revoked (HTTP 401); reconnect GitHub."));
        }
        if !resp.status().is_success() {
            return Err(format!("GitHub installation lookup returned HTTP {status}"));
        }
        let text = resp.text().await.map_err(|e| scrub(&e.to_string(), gh_token))?;
        let body: InstallationsPage = serde_json::from_str(&text)
            .map_err(|e| scrub(&format!("Unreadable GitHub installation payload: {e}"), gh_token))?;
        let full_page = body.installations.len() == 100;
        all.extend(body.installations);
        if !full_page {
            break;
        }
    }
    Ok(all)
}

/// Inspects least-privilege GitHub App installation permissions and org membership read-only.
/// Never modifies or weakens any repository, organization, or provider security policy.
pub async fn inspect_installation_permissions(
    http: &reqwest::Client,
    api_base: &str,
    gh_token: &str,
    owner_org: Option<&str>,
) -> Result<InstallationPermissionReport, String> {
    let target_org = owner_org
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(core_gh::validate_org_name)
        .transpose()
        .map_err(|e| e.to_string())?;
    let installs = list_installations(http, api_base, gh_token).await?;
    let matched = installs.into_iter().find(|entry| {
        let Some(acct) = entry.account.as_ref() else { return false };
        match target_org.as_deref() {
            Some(org) => {
                acct.kind.as_deref() == Some("Organization")
                    && acct.login.as_deref().is_some_and(|l| l.eq_ignore_ascii_case(org))
            }
            None => acct.kind.as_deref() == Some("User"),
        }
    });

    let target_label = match target_org.as_deref() {
        Some(org) => format!("org:{org}"),
        None => String::from("personal"),
    };
    let target_human = target_org.as_deref().unwrap_or("your Personal Account");

    let active_org_member = match target_org.as_deref() {
        Some(org) => check_org_membership(http, api_base, gh_token, org).await,
        None => None,
    };

    let Some(entry) = matched else {
        return Ok(InstallationPermissionReport {
            target: target_label,
            installed: false,
            administration_write: false,
            contents_write: false,
            workflows_write: false,
            active_org_member,
            can_create_and_seed_repo: false,
            can_write_workflows: false,
            guidance: Some(app_install_guidance(github_client_id(), GITHUB_APP_INSTALL_URL, target_human)),
        });
    };

    let perms = entry.permissions.as_ref();
    let administration_write = perms.and_then(|p| p.administration.as_deref()) == Some("write");
    let contents_write = perms.and_then(|p| p.contents.as_deref()) == Some("write");
    let workflows_write = perms.and_then(|p| p.workflows.as_deref()) == Some("write");

    let member_ok = active_org_member != Some(false);
    let can_create_and_seed_repo = administration_write && contents_write && member_ok;
    let can_write_workflows = can_create_and_seed_repo && workflows_write;

    let guidance = if can_create_and_seed_repo {
        None
    } else if active_org_member == Some(false) {
        Some(format!(
            "You are not an active member of {target_human}. Choose your Personal Account or an organization where you hold active membership."
        ))
    } else {
        Some(app_install_guidance(github_client_id(), GITHUB_APP_INSTALL_URL, target_human))
    };

    Ok(InstallationPermissionReport {
        target: target_label,
        installed: true,
        administration_write,
        contents_write,
        workflows_write,
        active_org_member,
        can_create_and_seed_repo,
        can_write_workflows,
        guidance,
    })
}

async fn ensure_target_installation(
    http: &reqwest::Client,
    api_base: &str,
    gh_token: &str,
    owner_org: Option<&str>,
) -> Result<(), String> {
    if !gh_token.starts_with("ghu_") {
        return Ok(());
    }
    let report = inspect_installation_permissions(http, api_base, gh_token, owner_org).await?;
    if !report.can_create_and_seed_repo {
        let fallback = app_install_guidance(
            github_client_id(),
            GITHUB_APP_INSTALL_URL,
            owner_org.unwrap_or("your Personal Account"),
        );
        return Err(report.guidance.unwrap_or(fallback));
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
    let clean_name = validate_repo_name(repo_name)?;
    let clean_org = owner_org
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(core_gh::validate_org_name)
        .transpose()
        .map_err(|e| e.to_string())?;
    ensure_target_installation(http, api_base, gh_token, clean_org.as_deref()).await?;
    let endpoint = match clean_org.as_deref() {
        Some(org) => format!("{api_base}/orgs/{org}/repos"),
        None => format!("{api_base}/user/repos"),
    };
    let create = http
        .post(endpoint)
        .bearer_auth(gh_token)
        .header("user-agent", "webseidon-desktop/1.0.0")
        .header("accept", "application/vnd.github+json")
        .json(&serde_json::json!({
            "name": clean_name,
            "private": private_repo,
            "auto_init": true,
            "description": "Website scaffolded with Webseidon on Cloudflare Free Workers"
        }))
        .send()
        .await
        .map_err(|e| scrub(&e.without_url().to_string(), gh_token))?;
    if !create.status().is_success() {
        let code = create.status().as_u16();
        if code == 401 {
            return Err(String::from("GitHub session expired or revoked (HTTP 401); reconnect GitHub."));
        }
        if matches!(code, 403 | 404) {
            return Err(match clean_org.as_deref() {
                Some(org) => format!(
                    "GitHub denied repository creation in {org} (HTTP {code}). Confirm you are an active organization member allowed to create repositories and that the GitHub App is installed on {org} with Administration and Contents write access."
                ),
                None => format!(
                    "GitHub denied personal repository creation (HTTP {code}). Confirm the GitHub App is installed on your Personal Account with Administration and Contents write access."
                ),
            });
        }
        return Err(format!("GitHub repo creation returned HTTP {code}"));
    }
    let text = create.text().await.map_err(|e| scrub(&e.to_string(), gh_token))?;
    let info: serde_json::Value = serde_json::from_str(&text)
        .map_err(|e| scrub(&format!("Unreadable GitHub repo creation response: {e}"), gh_token))?;
    let full_name = info["full_name"]
        .as_str()
        .ok_or_else(|| String::from("Missing repo full_name"))?
        .to_owned();
    let html_url = info["html_url"].as_str().unwrap_or("").to_owned();

    for (path, content) in build_seed_files(&clean_name, site_class, workers_url) {
        let encoded = base64::engine::general_purpose::STANDARD.encode(content.as_bytes());
        let put = http
            .put(format!("{api_base}/repos/{full_name}/contents/{path}"))
            .bearer_auth(gh_token)
            .header("user-agent", "webseidon-desktop/1.0.0")
            .header("accept", "application/vnd.github+json")
            .json(&serde_json::json!({
                "message": format!("feat: add Webseidon seed file {path}"),
                "content": encoded
            }))
            .send()
            .await
            .map_err(|e| scrub(&e.without_url().to_string(), gh_token))?;
        if !put.status().is_success() {
            return Err(format!("Failed seeding {path}: HTTP {}", put.status().as_u16()));
        }
    }
    Ok(if html_url.is_empty() { format!("https://github.com/{full_name}") } else { html_url })
}

#[cfg(test)]
mod tests {
    use super::*;
    use core_gh::{GitHubAuth, GitHubError, PollOutcome};
    use std::net::Ipv4Addr;
    use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener};

    #[test]
    fn seed_files_omit_workflows_secrets_and_em_dashes() {
        assert_eq!(validate_repo_name("My-Site-1").unwrap(), "my-site-1");
        assert!(validate_repo_name(&"a".repeat(63)).is_ok());
        assert!(validate_repo_name(&"a".repeat(64)).is_err());
        assert!(validate_repo_name("-bad").is_err());
        assert!(validate_repo_name("bad/name").is_err());

        let seeds = build_seed_files("my-site", "startup", "https://my-site.workers.dev");
        assert!(!seeds.iter().any(|(p, _)| p.starts_with(".github/workflows/")));
        let harbor: serde_json::Value = serde_json::from_str(&seeds.iter().find(|(p, _)| p == ".webseidon/harbor.json").unwrap().1).unwrap();
        assert_eq!(harbor["schemaVersion"], 2);
        assert_eq!(harbor["voyagePct"], 0);
        assert_eq!(harbor["completedNodes"], serde_json::json!([]));
        let wrangler = &seeds.iter().find(|(p, _)| p == "wrangler.jsonc").unwrap().1;
        assert!(wrangler.contains("[\"/mcp\", \"/api/*\"]"));
        assert!(!wrangler.contains("r2_buckets"));
        for (path, content) in &seeds {
            assert!(!content.contains("\u{2014}"), "em dash in {path}");
            assert!(!content.contains("ghu_"), "token in {path}");
            assert!(!content.contains("ghp_"), "token in {path}");
        }
    }

    #[test]
    fn device_flow_uses_fine_grained_app_and_redacts_device_code() {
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
                let body = r#"{"device_code":"dev_secret_xyz","user_code":"ABCD-1234","verification_uri":"https://github.com/login/device","expires_in":900,"interval":5}"#;
                let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                sock.write_all(resp.as_bytes()).await.unwrap();
            });
            let http = reqwest::Client::new();
            let prompt = core_gh::start_device_flow(&http, &format!("http://127.0.0.1:{port}"), github_client_id()).await.unwrap();
            let dbg = format!("{prompt:?}");
            assert!(!dbg.contains("dev_secret_xyz"), "Debug leaked device_code: {dbg}");
            let pub_json = serde_json::to_string(&prompt.public_view()).unwrap();
            assert!(!pub_json.contains("dev_secret_xyz"), "PublicDevicePrompt leaked device_code: {pub_json}");
            assert!(!pub_json.contains("device_code"), "PublicDevicePrompt included device_code field: {pub_json}");
            assert_eq!(prompt.public_view().user_code, "ABCD-1234");

            let req = rx.await.unwrap();
            assert!(!req.contains("scope="), "Fine-grained GitHub App must not request classic OAuth scopes: {req}");
            assert!(!req.contains("public_repo"));
            assert!(req.contains(github_client_id()));

            // Reject classic OAuth App IDs (Ov...) and pending placeholders.
            assert!(validate_client_id("Ov23liBZxlSZyL2TjTs2").is_err());
            assert!(validate_client_id("WEBSEIDON_GH_CLIENT_ID_PENDING").is_err());
            assert!(validate_client_id("Iv").is_err());
            assert!(validate_client_id("Iv23 bad").is_err());
            assert!(validate_client_id("Iv23\u{00A0}abc").is_err());
            assert!(core_gh::start_device_flow(&http, &format!("http://127.0.0.1:{port}"), "Ov23liBZxlSZyL2TjTs2").await.is_err());

            let default_msg = app_install_guidance(DEFAULT_GITHUB_CLIENT_ID, None, "your Personal Account");
            assert!(default_msg.contains(DEFAULT_GITHUB_APP_INSTALL_URL));
            let custom_msg = app_install_guidance("Iv23CustomApp123", None, "acme");
            assert!(!custom_msg.contains(DEFAULT_GITHUB_APP_INSTALL_URL));
            assert!(custom_msg.contains("Iv23CustomApp123"));
            let custom_url_msg = app_install_guidance("Iv23CustomApp123", Some("https://github.com/apps/staging-app/installations/new"), "acme");
            assert!(custom_url_msg.contains("https://github.com/apps/staging-app/installations/new"));
        });
    }

    #[test]
    fn device_flow_lifecycle_handles_pending_slow_down_denied_expired_and_cancel() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let replies = vec![
                r#"{"error":"authorization_pending"}"#,
                r#"{"error":"slow_down","interval":10}"#,
                r#"{"error":"access_denied"}"#,
                r#"{"error":"expired_token"}"#,
                r#"{"access_token":"ghu_live_mock_tok","expires_in":28800}"#,
            ];
            tokio::spawn(async move {
                for body in replies {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let mut buf = [0u8; 4096];
                    let _ = sock.read(&mut buf).await.unwrap();
                    let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let url = format!("http://127.0.0.1:{port}");
            assert!(matches!(
                core_gh::poll_device_flow(&http, &url, "Iv23li8FD2h9CKzkqx6l", "dev1", 5).await.unwrap(),
                PollOutcome::Pending
            ));
            assert!(matches!(
                core_gh::poll_device_flow(&http, &url, "Iv23li8FD2h9CKzkqx6l", "dev1", 5).await.unwrap(),
                PollOutcome::SlowDown { interval: 10 }
            ));
            assert_eq!(
                core_gh::poll_device_flow(&http, &url, "Iv23li8FD2h9CKzkqx6l", "dev1", 5).await.err(),
                Some(GitHubError::Denied)
            );
            assert_eq!(
                core_gh::poll_device_flow(&http, &url, "Iv23li8FD2h9CKzkqx6l", "dev1", 5).await.err(),
                Some(GitHubError::Expired)
            );
            let authorized = core_gh::poll_device_flow(&http, &url, "Iv23li8FD2h9CKzkqx6l", "dev1", 5).await.unwrap();
            assert!(matches!(authorized, PollOutcome::Authorized(_)));

            // Disconnect cancels any pending generation so stale commits fail closed.
            let auth = GitHubAuth::new();
            let generation = auth.begin_start();
            assert!(auth.is_generation_current(generation));
            auth.disconnect();
            assert!(!auth.is_generation_current(generation));
            assert_eq!(auth.bearer().unwrap_err(), GitHubError::NotAuthenticated);
        });
    }

    #[test]
    fn installation_permissions_enforce_write_and_active_org_membership() {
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
                            r#"{"total_count":4,"installations":[{"account":{"login":"alice","type":"User"},"permissions":{"administration":"write","contents":"write","workflows":"read"}},{"account":{"login":"colorado-startups","type":"Organization"},"permissions":{"administration":"write","contents":"write","workflows":"write"}},{"account":{"login":"outside-org","type":"Organization"},"permissions":{"administration":"write","contents":"write"}},{"account":{"login":"readonly-org","type":"Organization"},"permissions":{"administration":"read","contents":"write"}}]}"#,
                        )
                    } else if req.starts_with("GET /user/memberships/orgs/colorado-startups") {
                        ("200 OK", r#"{"state":"active"}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/outside-org") {
                        ("404 Not Found", r#"{"message":"Not Found"}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/readonly-org") {
                        ("200 OK", r#"{"state":"active"}"#)
                    } else if req.starts_with("GET /user/memberships/orgs/missing-org") {
                        ("404 Not Found", r#"{"message":"Not Found"}"#)
                    } else if req.starts_with("POST /orgs/outside-org/repos") {
                        panic!("Must not POST repo creation for outside collaborator org");
                    } else if req.starts_with("POST /orgs/readonly-org/repos") {
                        panic!("Must not POST repo creation for read-only installation");
                    } else {
                        panic!("Unexpected request: {req}");
                    };
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");

            let personal = inspect_installation_permissions(&http, &base, "ghu_tok", None).await.unwrap();
            assert!(personal.installed);
            assert!(personal.administration_write);
            assert!(personal.contents_write);
            assert!(!personal.workflows_write);
            assert!(personal.can_create_and_seed_repo);
            assert!(!personal.can_write_workflows);
            assert!(personal.guidance.is_none());

            let org = inspect_installation_permissions(&http, &base, "ghu_tok", Some("colorado-startups")).await.unwrap();
            assert!(org.can_create_and_seed_repo);
            assert!(org.can_write_workflows);
            assert_eq!(org.active_org_member, Some(true));

            let outside = inspect_installation_permissions(&http, &base, "ghu_tok", Some("outside-org")).await.unwrap();
            assert!(!outside.can_create_and_seed_repo);
            assert_eq!(outside.active_org_member, Some(false));
            assert!(outside.guidance.as_deref().unwrap_or("").contains("not an active member"));

            let ro = inspect_installation_permissions(&http, &base, "ghu_tok", Some("readonly-org")).await.unwrap();
            assert!(!ro.can_create_and_seed_repo);
            assert!(ro.guidance.as_deref().unwrap_or("").contains(DEFAULT_GITHUB_APP_INSTALL_URL));

            let missing = inspect_installation_permissions(&http, &base, "ghu_tok", Some("missing-org")).await.unwrap();
            assert!(!missing.installed);
            assert!(!missing.can_create_and_seed_repo);

            // create_and_seed_repo fails closed before POST for both outside-org and readonly-org.
            assert!(create_and_seed_repo(&http, &base, "ghu_tok", "my-site", false, "startup", "https://my-site.workers.dev", Some("outside-org")).await.is_err());
            assert!(create_and_seed_repo(&http, &base, "ghu_tok", "my-site", false, "startup", "https://my-site.workers.dev", Some("readonly-org")).await.is_err());
        });
    }

    #[test]
    fn missing_contents_write_and_http_401_fail_closed_without_leaking_token() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let secret = "ghu_secret_never_leak_999";
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                let responses = [
                    ("200 OK", r#"{"total_count":1,"installations":[{"account":{"login":"alice","type":"User"},"permissions":{"administration":"write","contents":"read"}}]}"#),
                    ("401 Unauthorized", r#"{"message":"Bad credentials"}"#),
                ];
                for (status, body) in responses {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let mut buf = [0u8; 4096];
                    let _ = sock.read(&mut buf).await.unwrap();
                    let resp = format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            });
            let http = reqwest::Client::new();
            let base = format!("http://127.0.0.1:{port}");
            let no_contents = inspect_installation_permissions(&http, &base, secret, None).await.unwrap();
            assert!(no_contents.installed);
            assert!(no_contents.administration_write);
            assert!(!no_contents.contents_write);
            assert!(!no_contents.can_create_and_seed_repo);
            assert!(no_contents.guidance.is_some());

            let err401 = inspect_installation_permissions(&http, &base, secret, None).await.unwrap_err();
            assert!(err401.contains("401"), "unexpected 401 err: {err401}");
            assert!(!err401.contains(secret), "token leaked: {err401}");
        });
    }

    #[test]
    fn verify_branch_head_checks_exact_commit_encodes_slashes_and_fails_closed() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let expected = "0123456789abcdef0123456789abcdef01234567";
            let other = "fedcba9876543210fedcba9876543210fedcba98";
            let secret = "ghu_secret_ref_tok";
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                let responses = [
                    ("200 OK", format!(r#"{{"ref":"refs/heads/release/v1","object":{{"type":"commit","sha":"{expected}"}}}}"#)),
                    ("200 OK", format!(r#"{{"ref":"refs/heads/main","object":{{"type":"commit","sha":"{other}"}}}}"#)),
                    ("404 Not Found", String::from(r#"{"message":"Not Found"}"#)),
                    ("401 Unauthorized", format!(r#"{{"message":"Bad token {secret}"}}"#)),
                ];
                for (status, body) in responses {
                    let (mut sock, _) = listener.accept().await.unwrap();
                    let mut buf = [0u8; 4096];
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
            assert_eq!(encode_branch_ref_path("release/v1+hotfix"), "release/v1%2Bhotfix");

            // Exact match on slashed branch succeeds
            verify_branch_head(&http, &base, secret, "colorado-startups", "my-site", "release/v1", expected)
                .await
                .unwrap();

            // Mismatch fails closed
            let mismatch = verify_branch_head(&http, &base, secret, "colorado-startups", "my-site", "main", expected)
                .await
                .unwrap_err();
            assert!(mismatch.contains("Stale source commit"));
            assert!(mismatch.contains(other));

            // 404 fails closed
            let not_found = verify_branch_head(&http, &base, secret, "colorado-startups", "my-site", "missing", expected)
                .await
                .unwrap_err();
            assert!(not_found.contains("404"));

            // 401 fails closed without leaking token
            let unauth = verify_branch_head(&http, &base, secret, "colorado-startups", "my-site", "main", expected)
                .await
                .unwrap_err();
            assert!(unauth.contains("401"));
            assert!(!unauth.contains(secret));

            // Bad SHA fails locally
            assert!(
                verify_branch_head(&http, &base, secret, "colorado-startups", "my-site", "main", "not-a-sha")
                    .await
                    .is_err()
            );
        });
    }
}
