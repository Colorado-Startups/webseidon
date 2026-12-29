//! Webseidon Linux Desktop: Free Apache-2.0 Tauri 2 OS perimeter for Ubuntu & Linux.
//! Wraps Cloudflare OAuth PKCE ($0 Workers + Static Assets), GitHub Device Flow,
//! and explicit approval confirmation before publishing any live website or MCP Worker.

mod cloudflare;
mod github;
mod oauth;
mod state;

use std::{
    sync::{
        Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::Duration,
};
use tauri::{
    AppHandle, Manager, State, WindowEvent,
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use tokio::sync::oneshot;

const SERVICE: &str = "org.coloradostartups.webseidon";
const SECRETS: [&str; 1] = ["app-secret"];

fn entry(name: &str) -> Result<keyring::Entry, String> {
    if !SECRETS.contains(&name) {
        return Err(format!("{name} is not a Webseidon secret"));
    }
    keyring::Entry::new(SERVICE, name).map_err(|e| e.to_string())
}

struct OAuthSession {
    cf_token: Mutex<Option<oauth::Token>>,
    cf_cancel: Mutex<Option<oneshot::Sender<()>>>,
    cf_gen: AtomicU64,
    gh_token: Mutex<Option<String>>,
    next_id: AtomicU64,
    pending_approve: Mutex<std::collections::HashMap<String, oneshot::Sender<bool>>>,
    pending_payload: Mutex<std::collections::HashMap<String, String>>,
    harbor_lock: Mutex<()>,
    http: reqwest::Client,
}

impl Default for OAuthSession {
    fn default() -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .expect("HTTP client initialization failed");
        Self {
            cf_token: Mutex::new(None),
            cf_cancel: Mutex::new(None),
            cf_gen: AtomicU64::new(0),
            gh_token: Mutex::new(None),
            next_id: AtomicU64::new(0),
            pending_approve: Mutex::new(std::collections::HashMap::new()),
            pending_payload: Mutex::new(std::collections::HashMap::new()),
            harbor_lock: Mutex::new(()),
            http,
        }
    }
}

#[tauri::command]
async fn secret_get(name: String) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || match entry(&name)?.get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn secret_set(name: String, value: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || entry(&name)?.set_password(&value).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn secret_delete(name: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || match entry(&name)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn approve_ready(window: tauri::Window, state: State<'_, OAuthSession>) -> Result<String, String> {
    let label = window.label().to_owned();
    let payload = state.pending_payload.lock().unwrap().get(&label).cloned().unwrap_or_default();
    Ok(payload)
}

#[tauri::command]
fn approve_answer(window: tauri::Window, approved: bool, state: State<'_, OAuthSession>) {
    let label = window.label().to_owned();
    if let Some(tx) = state.pending_approve.lock().unwrap().remove(&label) {
        let _ = tx.send(approved);
    }
    let _ = window.close();
}

#[tauri::command]
async fn cf_connect(app: AppHandle, state: State<'_, OAuthSession>) -> Result<bool, oauth::ConnectError> {
    if let Some(prev) = state.cf_cancel.lock().unwrap().take() {
        let _ = prev.send(());
    }
    let session_gen = state.cf_gen.fetch_add(1, Ordering::SeqCst).wrapping_add(1);
    let (cancel_tx, cancel_rx) = oneshot::channel();
    *state.cf_cancel.lock().unwrap() = Some(cancel_tx);
    let token = oauth::run_loopback_pkce(
        &state.http,
        oauth::CLIENT_ID,
        oauth::AUTHORIZE_URL,
        oauth::TOKEN_URL,
        |url| app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string()),
        cancel_rx,
    )
    .await?;
    if state.cf_gen.load(Ordering::SeqCst) != session_gen {
        return Err(oauth::ConnectError::Cancelled);
    }
    *state.cf_token.lock().unwrap() = Some(token);
    Ok(true)
}

#[tauri::command]
fn cf_disconnect(state: State<'_, OAuthSession>) {
    state.cf_gen.fetch_add(1, Ordering::SeqCst);
    if let Some(tx) = state.cf_cancel.lock().unwrap().take() {
        let _ = tx.send(());
    }
    *state.cf_token.lock().unwrap() = None;
}

#[tauri::command]
async fn cf_accounts(state: State<'_, OAuthSession>) -> Result<Vec<cloudflare::Account>, String> {
    let bearer = state.cf_token.lock().unwrap()
        .as_ref()
        .ok_or_else(|| String::from("Connect Cloudflare first"))?
        .bearer()
        .map_err(|e| e.to_string())?
        .to_owned();
    let client = cloudflare::Client { http: &state.http, base: cloudflare::API, bearer: &bearer };
    client.accounts().await.map_err(|e| format!("{e:?}"))
}

pub fn build_starter_worker_js(script_name: &str) -> String {
    let clean = cloudflare::validate_script_name(script_name).unwrap_or_else(|_| String::from("webseidon-site"));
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
      if (req.method !== 'POST') return json({{ error: 'Method not allowed; use POST /mcp' }}, 405, {{ allow: 'POST, OPTIONS' }});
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

#[tauri::command]
async fn cf_deploy_site(
    app: AppHandle,
    account_id: String,
    script_name: String,
    summary_json: String,
    allow_overwrite: Option<bool>,
    state: State<'_, OAuthSession>,
) -> Result<String, String> {
    let bearer = state.cf_token.lock().unwrap()
        .as_ref()
        .ok_or_else(|| String::from("Connect Cloudflare first"))?
        .bearer()
        .map_err(|e| e.to_string())?
        .to_owned();
    let client = cloudflare::Client { http: &state.http, base: cloudflare::API, bearer: &bearer };
    let exists = client.script_exists(&account_id, &script_name).await.map_err(|e| format!("{e:?}"))?;
    if exists && !allow_overwrite.unwrap_or(false) {
        return Err(format!("Worker '{script_name}' already exists on this Cloudflare account. Check Replace existing live Worker or pick a new name."));
    }

    let modal_payload = if exists {
        let mut val: serde_json::Value = serde_json::from_str(&summary_json).unwrap_or_else(|_| serde_json::json!({ "summary": summary_json }));
        if let Some(obj) = val.as_object_mut() {
            obj.insert(String::from("replacesExistingLiveWorker"), serde_json::Value::Bool(true));
        }
        serde_json::to_string_pretty(&val).unwrap_or(summary_json)
    } else {
        summary_json
    };

    let id = state.next_id.fetch_add(1, Ordering::Relaxed);
    let label = format!("approve-{id}");
    let (tx, rx) = oneshot::channel();
    state.pending_payload.lock().unwrap().insert(label.clone(), modal_payload);
    state.pending_approve.lock().unwrap().insert(label.clone(), tx);

    let win = tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App("approve.html".into()))
        .title("Approve Cloudflare Site Publish")
        .inner_size(520.0, 440.0)
        .resizable(false)
        .build()
        .map_err(|e| e.to_string())?;
    let _ = win.set_focus();

    let approved = tokio::time::timeout(Duration::from_secs(300), rx)
        .await
        .ok()
        .and_then(|r| r.ok())
        .unwrap_or(false);
    state.pending_payload.lock().unwrap().remove(&label);
    state.pending_approve.lock().unwrap().remove(&label);
    if !approved {
        return Err(String::from("Publish approval cancelled"));
    }

    // Re-check immediately before PUT so a Worker created during the approval window is not overwritten silently
    // (a narrow TOCTOU window remains because Cloudflare's script PUT API has no create-only precondition header).
    if !allow_overwrite.unwrap_or(false) && client.script_exists(&account_id, &script_name).await.map_err(|e| format!("{e:?}"))? {
        return Err(format!("Worker '{script_name}' was created while approval was open. Pick a new name or explicitly check Replace existing live Worker."));
    }

    let clean_name = cloudflare::validate_script_name(&script_name).map_err(|e| format!("{e:?}"))?;
    let starter_html = format!("<!doctype html><html><head><meta charset='utf-8'><title>{clean_name}</title></head><body><h1>{clean_name}</h1><p>Deployed by Webseidon on Cloudflare Free Workers with Remote /mcp.</p></body></html>");
    let worker_js = build_starter_worker_js(&script_name);
    client.deploy_static_site(&account_id, &script_name, starter_html.as_bytes(), &worker_js)
        .await
        .map_err(|e| format!("{e:?}"))
}

#[tauri::command]
async fn gh_device_start(state: State<'_, OAuthSession>) -> Result<github::DeviceCodeResponse, String> {
    github::start_device_flow(&state.http, "https://github.com", github::GITHUB_CLIENT_ID).await
}

#[tauri::command]
async fn gh_device_poll(device_code: String, state: State<'_, OAuthSession>) -> Result<github::DevicePollResult, String> {
    let (tok, interval) = github::poll_device_token(&state.http, "https://github.com", github::GITHUB_CLIENT_ID, &device_code).await?;
    match tok {
        Some(t) => {
            *state.gh_token.lock().unwrap() = Some(t);
            Ok(github::DevicePollResult::Complete { login: String::from("connected") })
        }
        None => Ok(github::DevicePollResult::Pending { interval }),
    }
}

#[tauri::command]
async fn gh_orgs(state: State<'_, OAuthSession>) -> Result<Vec<github::OrgEntry>, String> {
    let tok = state.gh_token.lock().unwrap().clone().ok_or_else(|| String::from("Sign in to GitHub first"))?;
    github::list_orgs(&state.http, github::GITHUB_API, &tok).await
}

#[tauri::command]
async fn gh_create_and_seed_repo(
    repo_name: String,
    private_repo: bool,
    site_class: String,
    workers_url: String,
    owner_org: Option<String>,
    state: State<'_, OAuthSession>,
) -> Result<String, String> {
    let tok = state.gh_token.lock().unwrap().clone().ok_or_else(|| String::from("Sign in to GitHub first"))?;
    github::create_and_seed_repo(
        &state.http,
        github::GITHUB_API,
        &tok,
        &repo_name,
        private_repo,
        &site_class,
        &workers_url,
        owner_org.as_deref(),
    )
    .await
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditFetchResult {
    pub status: u16,
    pub has_csp_headers: bool,
    pub body_bytes: usize,
    pub body_prefix: String,
}

pub fn is_blocked_ip(ip: std::net::IpAddr) -> bool {
    match ip {
        std::net::IpAddr::V4(v4) => {
            let o = v4.octets();
            o[0] == 0 // "this host on this network" 0.0.0.0/8
                || v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_unspecified()
                || v4.is_broadcast()
                || v4.is_multicast()
                || (o[0] == 100 && (64..=127).contains(&o[1])) // CGNAT 100.64.0.0/10
        }
        std::net::IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || ((v6.segments()[0] & 0xfe00) == 0xfc00) // ULA fc00::/7
                || ((v6.segments()[0] & 0xffc0) == 0xfe80) // link-local fe80::/10
                || v6.to_ipv4_mapped().is_some_and(|v4| is_blocked_ip(std::net::IpAddr::V4(v4)))
        }
    }
}

pub fn validate_public_https_url(raw: &str) -> Result<url::Url, String> {
    let parsed = url::Url::parse(raw.trim()).map_err(|_| String::from("Invalid HTTPS URL"))?;
    if parsed.scheme() != "https" {
        return Err(String::from("Only https:// URLs are allowed"));
    }
    match parsed.host() {
        Some(url::Host::Domain(domain)) => {
            let host = domain.to_ascii_lowercase();
            let host_no_dot = host.trim_end_matches('.');
            if host_no_dot.is_empty()
                || host_no_dot == "localhost"
                || host_no_dot.ends_with(".localhost")
                || host_no_dot.ends_with(".local")
                || host_no_dot.ends_with(".internal")
            {
                return Err(String::from("Private or loopback hosts are blocked"));
            }
        }
        Some(url::Host::Ipv4(v4)) => {
            if is_blocked_ip(std::net::IpAddr::V4(v4)) {
                return Err(String::from("Private or loopback IP targets are blocked"));
            }
        }
        Some(url::Host::Ipv6(v6)) => {
            if is_blocked_ip(std::net::IpAddr::V6(v6)) {
                return Err(String::from("Private or loopback IP targets are blocked"));
            }
        }
        None => return Err(String::from("Missing URL host")),
    }
    Ok(parsed)
}

pub async fn fetch_verified_https(http_template: Option<reqwest::Client>, parsed: url::Url) -> Result<AuditFetchResult, String> {
    let port = parsed.port_or_known_default().unwrap_or(443);
    let pinned_http = if let Some(client) = http_template {
        client
    } else {
        let mut builder = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .redirect(reqwest::redirect::Policy::none());
        match parsed.host() {
            Some(url::Host::Domain(domain)) => {
                let resolved: Vec<std::net::SocketAddr> = tokio::net::lookup_host((domain, port))
                    .await
                    .map_err(|_| String::from("DNS lookup failed"))?
                    .collect();
                if resolved.is_empty() || resolved.iter().any(|a| is_blocked_ip(a.ip())) {
                    return Err(String::from("Resolved IP is private or blocked"));
                }
                builder = builder.resolve_to_addrs(domain, &resolved);
            }
            Some(url::Host::Ipv4(v4)) if !is_blocked_ip(std::net::IpAddr::V4(v4)) => {}
            Some(url::Host::Ipv6(v6)) if !is_blocked_ip(std::net::IpAddr::V6(v6)) => {}
            _ => return Err(String::from("Private or invalid host blocked")),
        }
        builder.build().map_err(|e| e.to_string())?
    };

    let mut resp = pinned_http
        .get(parsed)
        .header("user-agent", "webseidon-desktop/1.0.0")
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?;
    let status = resp.status().as_u16();
    let has_csp_headers = resp.headers().contains_key("content-security-policy");
    const MAX_CAP: usize = 256 * 1024;
    let mut buf = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|e| e.without_url().to_string())? {
        let take = (MAX_CAP - buf.len()).min(chunk.len());
        buf.extend_from_slice(&chunk[..take]);
        if buf.len() >= MAX_CAP {
            break;
        }
    }
    let body_bytes = buf.len();
    let body_prefix = String::from_utf8_lossy(&buf).into_owned();
    Ok(AuditFetchResult {
        status,
        has_csp_headers,
        body_bytes,
        body_prefix,
    })
}

#[tauri::command]
async fn audit_fetch_https(url: String) -> Result<AuditFetchResult, String> {
    let parsed = validate_public_https_url(&url)?;
    fetch_verified_https(None, parsed).await
}

fn harbor_store(app: &AppHandle) -> Result<state::ProfileStore, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(state::ProfileStore::new(dir))
}

#[tauri::command]
fn harbor_state_load(app: AppHandle, state: State<'_, OAuthSession>) -> Result<Option<String>, String> {
    let _guard = state.harbor_lock.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.load_active()
}

#[tauri::command]
fn harbor_state_save(app: AppHandle, state: State<'_, OAuthSession>, state_json: String) -> Result<(), String> {
    let _guard = state.harbor_lock.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.save_active(&state_json)
}

#[tauri::command]
fn harbor_profile_load(app: AppHandle, state: State<'_, OAuthSession>, site_id: String) -> Result<Option<String>, String> {
    let _guard = state.harbor_lock.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.load_profile(&site_id)
}

#[tauri::command]
fn harbor_profile_save(app: AppHandle, state: State<'_, OAuthSession>, site_id: String, state_json: String) -> Result<(), String> {
    let _guard = state.harbor_lock.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.save_profile(&site_id, &state_json)
}

#[tauri::command]
fn harbor_profiles_list(app: AppHandle, state: State<'_, OAuthSession>) -> Result<state::ProfilesIndex, String> {
    let _guard = state.harbor_lock.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.list_profiles()
}

pub fn validate_save_name(name: &str) -> Result<String, String> {
    let valid_ext = name.ends_with(".zip") || name.ends_with(".json");
    if !valid_ext || name.starts_with('.') || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err(format!("Unsupported download filename: {name}"));
    }
    Ok(name.to_owned())
}

#[tauri::command]
async fn save_download(app: AppHandle, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let safe_name = validate_save_name(&name)?;
    let ext = if safe_name.ends_with(".zip") { "zip" } else { "json" };
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_file_name(&safe_name)
            .add_filter("Webseidon export", &[ext])
            .blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(file_path) = picked else {
        return Err(String::from("Save cancelled"));
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path_buf, bytes).map_err(|e| e.to_string())?;
    Ok(path_buf.display().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(OAuthSession::default())
        .invoke_handler(tauri::generate_handler![
            secret_get,
            secret_set,
            secret_delete,
            approve_ready,
            approve_answer,
            cf_connect,
            cf_disconnect,
            cf_accounts,
            cf_deploy_site,
            gh_device_start,
            gh_device_poll,
            gh_orgs,
            gh_create_and_seed_repo,
            audit_fetch_https,
            harbor_state_load,
            harbor_state_save,
            harbor_profile_load,
            harbor_profile_save,
            harbor_profiles_list,
            save_download
        ])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open Webseidon", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Webseidon", true, None::<&str>)?;
            let mut tray = TrayIconBuilder::with_id("webseidon")
                .tooltip("Webseidon")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            let label = window.label();
            match event {
                WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed if label.starts_with("approve-") => {
                    let state = window.state::<OAuthSession>();
                    state.pending_payload.lock().unwrap().remove(label);
                    if let Some(tx) = state.pending_approve.lock().unwrap().remove(label) {
                        let _ = tx.send(false);
                    }
                }
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("Webseidon could not start");

    #[allow(unused_variables)]
    app.run(|app, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = event
            && let Some(w) = app.get_webview_window("main")
        {
            let _ = w.show();
            let _ = w.set_focus();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn save_name_validation_blocks_path_traversal_and_unknown_extensions() {
        assert_eq!(validate_save_name("Webseidon-Setup.zip").unwrap(), "Webseidon-Setup.zip");
        assert_eq!(validate_save_name("harbor.json").unwrap(), "harbor.json");
        for bad in ["../x.zip", "a/b.zip", "a\\b.zip", ".hidden.zip", "run.exe"] {
            assert!(validate_save_name(bad).is_err(), "{bad} should fail");
        }
        let worker = build_starter_worker_js("my-site");
        assert!(worker.contains("rpc.method === 'initialize'"));
        assert!(worker.contains("rpc.method === 'ping'"));
        assert!(worker.contains("rpc.method === 'tools/list'"));
        assert!(worker.contains("get_site_info"));
        assert!(worker.contains("Array.isArray(rpc)"));
        assert!(worker.contains("/api/health"));
    }

    #[test]
    fn ssrf_guard_blocks_private_loopback_and_non_https() {
        assert!(validate_public_https_url("https://webseidon-game.coloradostartups.workers.dev/llms.txt").is_ok());
        for bad in [
            "http://example.org",
            "https://localhost/mcp",
            "https://localhost./mcp",
            "https://foo.local./x",
            "https://metadata.google.internal./computeMetadata/v1",
            "https://0.1.2.3/",
            "https://127.0.0.1/mcp",
            "https://169.254.169.254/latest/meta-data",
            "https://10.0.0.1/",
            "https://192.168.1.1/",
            "https://[::1]/",
        ] {
            assert!(validate_public_https_url(bad).is_err(), "{bad} should be blocked");
        }
        assert!(validate_public_https_url("https://[2606:4700:4700::1111]/").is_ok());
        assert!(is_blocked_ip("100.64.0.1".parse().unwrap()));
        assert!(is_blocked_ip("0.5.5.5".parse().unwrap()));
        assert!(!is_blocked_ip("1.1.1.1".parse().unwrap()));
    }
}
