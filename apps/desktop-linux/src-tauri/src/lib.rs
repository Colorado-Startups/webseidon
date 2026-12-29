//! Webseidon Linux Desktop: Free Apache-2.0 Tauri 2 OS perimeter for Ubuntu & Linux.
//! Thin Rust bridge registering `tauri-plugin-character-kit` for shared PKCE OAuth,
//! GitHub Device Flow, Keyring allowlist, SHA-256 Wax Seal approvals, SSRF guard, state,
//! and file saves, plus Webseidon-specific `cf_deploy_site`, `gh_create_and_seed_repo`,
//! `auth_session_status`, and `gh_check_permissions`.

mod cloudflare;
mod github;
mod state;

use character_kit_core::oauth;
use serde::Serialize;
use serde_json::json;
use std::sync::Mutex;
use tauri::{
    AppHandle, Manager, State,
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
};
use tauri_plugin_character_kit::{PluginConfig, PluginState};

pub const CF_CLIENT_ID: &str = "68fcbc974940aa95d6a4dec4dc1e1034";
const SERVICE: &str = "org.coloradostartups.webseidon";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSessionStatus {
    pub cloudflare_connected: bool,
    pub github_connected: bool,
}

#[derive(Default)]
struct HarborStateLock(Mutex<()>);

pub fn build_plugin_config() -> PluginConfig {
    let mut config = PluginConfig::new("Webseidon", SERVICE);
    config.writable_secrets = vec![String::from("app-secret")];
    config.readable_secrets = vec![String::from("app-secret")];
    config.cf_provider = Some(oauth::Provider::cloudflare(CF_CLIENT_ID));
    let gh_client_id = github::validate_client_id(github::github_client_id())
        .expect("WEBSEIDON_GH_CLIENT_ID must be a fine-grained GitHub App ID (Iv...)");
    config.gh_client_id = Some(gh_client_id.to_owned());
    config.allowed_save_extensions = vec![String::from("zip"), String::from("json")];
    config.approval_path = String::from("approve.html");
    config.state_filename = String::from("harbor-state.json");
    config.user_agent = String::from("webseidon-desktop/1.0.0");
    config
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
fn auth_session_status(state: State<'_, PluginState>) -> AuthSessionStatus {
    AuthSessionStatus {
        cloudflare_connected: state.cf_bearer().is_ok(),
        github_connected: state.gh_bearer().is_ok(),
    }
}

#[tauri::command]
async fn gh_check_permissions(
    owner_org: Option<String>,
    state: State<'_, PluginState>,
) -> Result<github::InstallationPermissionReport, String> {
    let tok = state.gh_bearer()?;
    github::inspect_installation_permissions(&state.http, github::GITHUB_API, &tok, owner_org.as_deref()).await
}

#[tauri::command]
async fn cf_deploy_site(
    app: AppHandle,
    account_id: String,
    script_name: String,
    summary_json: String,
    allow_overwrite: Option<bool>,
    state: State<'_, PluginState>,
) -> Result<String, String> {
    let clean_account = cloudflare::validate_account_id(&account_id).map_err(|e| e.to_string())?.to_owned();
    let clean_script = cloudflare::validate_script_name(&script_name).map_err(|e| e.to_string())?;
    let bearer = state.cf_bearer()?;
    let client = cloudflare::Client { http: &state.http, base: cloudflare::API, bearer: &bearer };
    let exists = client.script_exists(&clean_account, &clean_script).await.map_err(|e| e.to_string())?;
    if exists && !allow_overwrite.unwrap_or(false) {
        return Err(format!("Worker '{clean_script}' already exists on this Cloudflare account. Check Replace existing live Worker or pick a new name."));
    }

    let mut approval_val: serde_json::Value =
        serde_json::from_str(&summary_json).unwrap_or_else(|_| json!({ "summary": summary_json }));
    if exists && let Some(obj) = approval_val.as_object_mut() {
        obj.insert(String::from("replacesExistingLiveWorker"), serde_json::Value::Bool(true));
    }

    state
        .request_approval(&app, "Approve Cloudflare Site Publish", &approval_val)
        .await?;

    let fresh_bearer = state.cf_bearer()?;
    let fresh_client = cloudflare::Client { http: &state.http, base: cloudflare::API, bearer: &fresh_bearer };
    if !allow_overwrite.unwrap_or(false) && fresh_client.script_exists(&clean_account, &clean_script).await.map_err(|e| e.to_string())? {
        return Err(format!("Worker '{clean_script}' was created while approval was open. Pick a new name or explicitly check Replace existing live Worker."));
    }

    let starter_html = format!("<!doctype html><html><head><meta charset='utf-8'><title>{clean_script}</title></head><body><h1>{clean_script}</h1><p>Deployed by Webseidon on Cloudflare Free Workers with Remote /mcp.</p></body></html>");
    let worker_js = build_starter_worker_js(&clean_script);
    fresh_client
        .deploy_static_site(&clean_account, &clean_script, starter_html.as_bytes(), &worker_js)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn gh_create_and_seed_repo(
    repo_name: String,
    private_repo: bool,
    site_class: String,
    workers_url: String,
    owner_org: Option<String>,
    state: State<'_, PluginState>,
) -> Result<String, String> {
    let tok = state.gh_bearer()?;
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

fn harbor_store(app: &AppHandle) -> Result<state::ProfileStore, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(state::ProfileStore::new(dir))
}

#[tauri::command]
fn harbor_state_load(app: AppHandle, lock: State<'_, HarborStateLock>) -> Result<Option<String>, String> {
    let _guard = lock.0.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.load_active()
}

#[tauri::command]
fn harbor_state_save(app: AppHandle, lock: State<'_, HarborStateLock>, state_json: String) -> Result<(), String> {
    let _guard = lock.0.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.save_active(&state_json)
}

#[tauri::command]
fn harbor_profile_load(app: AppHandle, lock: State<'_, HarborStateLock>, site_id: String) -> Result<Option<String>, String> {
    let _guard = lock.0.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.load_profile(&site_id)
}

#[tauri::command]
fn harbor_profile_save(app: AppHandle, lock: State<'_, HarborStateLock>, site_id: String, state_json: String) -> Result<(), String> {
    let _guard = lock.0.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.save_profile(&site_id, &state_json)
}

#[tauri::command]
fn harbor_profiles_list(app: AppHandle, lock: State<'_, HarborStateLock>) -> Result<state::ProfilesIndex, String> {
    let _guard = lock.0.lock().unwrap_or_else(|e| e.into_inner());
    harbor_store(&app)?.list_profiles()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let plugin = tauri_plugin_character_kit::init(build_plugin_config())
        .expect("Webseidon plugin config must be valid");
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(plugin)
        .manage(HarborStateLock::default())
        .invoke_handler(tauri::generate_handler![
            auth_session_status,
            gh_check_permissions,
            cf_deploy_site,
            gh_create_and_seed_repo,
            harbor_state_load,
            harbor_state_save,
            harbor_profile_load,
            harbor_profile_save,
            harbor_profiles_list,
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
    use character_kit_core::{
        files, net,
        oauth::{self, ConnectError, Flow, SignInSlot, Token},
        secrets::{MemoryStore, SecretError, SecretStore},
    };
    use std::{
        net::Ipv4Addr,
        sync::Arc,
        time::{Duration, SystemTime, UNIX_EPOCH},
    };
    use tokio::{
        io::{AsyncReadExt, AsyncWriteExt},
        net::{TcpListener, TcpStream},
    };

    #[test]
    fn plugin_config_validates_least_privilege_providers_and_secret_boundaries() {
        let cfg = build_plugin_config();
        cfg.validate().expect("Webseidon PluginConfig must validate");
        assert_eq!(cfg.writable_secrets, vec![String::from("app-secret")]);
        assert_eq!(cfg.readable_secrets, vec![String::from("app-secret")]);
        assert_eq!(cfg.allowed_save_extensions, vec![String::from("zip"), String::from("json")]);
        let cf = cfg.cf_provider.as_ref().expect("cf_provider must be configured");
        assert_eq!(cf.scope, "workers-scripts.admin");
        assert_eq!(cf.revoke_url.as_deref(), Some("https://dash.cloudflare.com/oauth2/revoke"));
        assert!(cfg.gh_client_id.as_deref().is_some_and(|id| id.starts_with("Iv")));

        assert_eq!(files::validate_save_name("Webseidon-Setup.zip", &["zip", "json"]).unwrap(), "Webseidon-Setup.zip");
        assert_eq!(files::validate_save_name("harbor.json", &["zip", "json"]).unwrap(), "harbor.json");
        for bad in ["../x.zip", "a/b.zip", "a\\b.zip", ".hidden.zip", "run.exe"] {
            assert!(files::validate_save_name(bad, &["zip", "json"]).is_err(), "{bad} should fail");
        }
        let worker = build_starter_worker_js("my-site");
        assert!(worker.contains("rpc.method === 'initialize'"));
        assert!(worker.contains("rpc.method === 'ping'"));
        assert!(worker.contains("rpc.method === 'tools/list'"));
        assert!(worker.contains("get_site_info"));
        assert!(worker.contains("Array.isArray(rpc)"));
        assert!(worker.contains("/api/health"));

        assert!(net::validate_public_https_url("https://webseidon-game.coloradostartups.workers.dev/llms.txt").is_ok());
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
            assert!(net::validate_public_https_url(bad).is_err(), "{bad} should be blocked");
        }
        assert!(net::validate_public_https_url("https://[2606:4700:4700::1111]/").is_ok());
        assert!(net::is_blocked_ip("100.64.0.1".parse().unwrap()));
        assert!(net::is_blocked_ip("0.5.5.5".parse().unwrap()));
        assert!(!net::is_blocked_ip("1.1.1.1".parse().unwrap()));
    }

    #[test]
    fn credential_lifecycle_restart_expiry_revocation_and_zero_webview_exposure() {
        let store = Arc::new(MemoryStore::new());
        let cfg = build_plugin_config();

        // Persist valid CF and GH tokens in native keychain store.
        let state = PluginState::with_shared_store(cfg.clone(), store.clone()).unwrap();
        let cf_tok = Token::with_refresh(String::from("cf-secret-xyz"), Some(String::from("cf-ref-xyz")), 900);
        let cf_dbg = format!("{cf_tok:?}");
        assert!(!cf_dbg.contains("cf-secret-xyz") && !cf_dbg.contains("cf-ref-xyz"));
        state.persist_cf_token(&cf_tok).unwrap();
        state.gh_auth.restore_token(Token::with_refresh(String::from("gh-secret-xyz"), None, 900));
        state.persist_gh_token().unwrap();

        // WebView allowlist blocks reading, writing, or deleting internal provider token keys.
        for key in ["__character_kit_cf_token", "__character_kit_gh_token"] {
            assert!(matches!(state.secrets.get(&cfg.service_id, key), Err(SecretError::UnknownKey(_))));
            assert!(matches!(state.secrets.set(&cfg.service_id, key, "evil"), Err(SecretError::UnknownKey(_))));
            assert!(matches!(state.secrets.delete(&cfg.service_id, key), Err(SecretError::UnknownKey(_))));
        }

        // Restart restores valid native sessions.
        let restarted = PluginState::with_shared_store(cfg.clone(), store.clone()).unwrap();
        assert_eq!(restarted.cf_bearer().unwrap(), "cf-secret-xyz");
        assert_eq!(restarted.gh_bearer().unwrap(), "gh-secret-xyz");

        // Disconnect clears both memory and keychain so next restart starts signed out.
        restarted.clear_cf_token().unwrap();
        restarted.disconnect_gh().unwrap();
        let after_disconnect = PluginState::with_shared_store(cfg.clone(), store.clone()).unwrap();
        assert!(after_disconnect.cf_bearer().is_err());
        assert!(after_disconnect.gh_bearer().is_err());

        // Expired and corrupted persisted entries auto-delete on restart and fail closed.
        let past = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs().saturating_sub(10);
        store
            .set(
                &cfg.service_id,
                "__character_kit_cf_token",
                &format!(r#"{{"secret":"expired-cf","refresh_secret":null,"expires_at_unix":{past}}}"#),
            )
            .unwrap();
        store
            .set(&cfg.service_id, "__character_kit_gh_token", "{not-valid-json")
            .unwrap();
        let after_bad = PluginState::with_shared_store(cfg.clone(), store.clone()).unwrap();
        assert!(after_bad.cf_bearer().is_err());
        assert!(after_bad.gh_bearer().is_err());
        assert_eq!(store.get(&cfg.service_id, "__character_kit_cf_token").unwrap(), None);
        assert_eq!(store.get(&cfg.service_id, "__character_kit_gh_token").unwrap(), None);

        // TTL <= 60s expires immediately inside Token (safety buffer).
        let short_tok = Token::new(String::from("short"), 30);
        assert!(short_tok.bearer().is_none());
    }

    #[test]
    fn cloudflare_pkce_cancel_deny_timeout_and_rfc7009_revoke() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let http = reqwest::Client::new();
            let provider = oauth::Provider::cloudflare(CF_CLIENT_ID);

            // Cancel aborts loopback listener immediately.
            let slot = SignInSlot::new();
            let (generation, cancel_rx) = slot.begin();
            let flow = Flow::begin(provider.clone(), "Webseidon").await.unwrap();
            assert!(slot.is_current(generation));
            slot.cancel();
            assert!(!slot.is_current(generation));
            assert_eq!(
                flow.finish(&http, Duration::from_secs(5), cancel_rx).await.unwrap_err(),
                ConnectError::Cancelled
            );

            // Access denied on callback maps to ConnectError::Denied.
            let (_gen_d, cancel_d) = slot.begin();
            let flow_d = Flow::begin(provider.clone(), "Webseidon").await.unwrap();
            let auth_url = flow_d.url.as_str();
            let query_str = auth_url.split_once('?').map(|(_, q)| q).unwrap();
            let q: std::collections::HashMap<_, _> = url_form_decode(query_str);
            assert_eq!(q["scope"], "workers-scripts.admin");
            assert_eq!(q["code_challenge_method"], "S256");
            let redirect_uri = &q["redirect_uri"];
            let port: u16 = redirect_uri
                .strip_prefix("http://127.0.0.1:")
                .and_then(|s| s.split('/').next())
                .and_then(|p| p.parse().ok())
                .unwrap();
            let st = q["state"].clone();
            tokio::spawn(async move {
                let mut sock = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).await.unwrap();
                let req = format!("GET /callback?error=access_denied&state={st} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n\r\n");
                sock.write_all(req.as_bytes()).await.unwrap();
                let mut buf = [0u8; 512];
                let _ = sock.read(&mut buf).await;
            });
            assert_eq!(
                flow_d.finish(&http, Duration::from_secs(5), cancel_d).await.unwrap_err(),
                ConnectError::Denied
            );

            // Timeout maps to ConnectError::TimedOut.
            let (_gen_t, cancel_t) = slot.begin();
            let flow_t = Flow::begin(provider.clone(), "Webseidon").await.unwrap();
            assert_eq!(
                flow_t.finish(&http, Duration::from_millis(50), cancel_t).await.unwrap_err(),
                ConnectError::TimedOut
            );

            // RFC 7009 revoke sends POST with token + client_id to provider revocation endpoint.
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let rport = listener.local_addr().unwrap().port();
            let (tx, rx) = tokio::sync::oneshot::channel();
            tokio::spawn(async move {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 4096];
                let n = sock.read(&mut buf).await.unwrap();
                let _ = tx.send(String::from_utf8_lossy(&buf[..n]).into_owned());
                let resp = "HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
                sock.write_all(resp.as_bytes()).await.unwrap();
            });
            let mock_provider = oauth::Provider {
                revoke_url: Some(format!("http://127.0.0.1:{rport}/oauth2/revoke")),
                ..provider
            };
            oauth::revoke(&http, &mock_provider, "cf_tok_to_revoke").await.unwrap();
            let req = rx.await.unwrap();
            assert!(req.starts_with("POST /oauth2/revoke "), "{req}");
            assert!(req.contains("token=cf_tok_to_revoke"));
            assert!(req.contains(&format!("client_id={CF_CLIENT_ID}")));
        });
    }

    fn url_form_decode(query: &str) -> std::collections::HashMap<String, String> {
        let mut out = std::collections::HashMap::new();
        for pair in query.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                out.insert(percent_decode(k), percent_decode(v));
            }
        }
        out
    }

    fn percent_decode(input: &str) -> String {
        let bytes = input.as_bytes();
        let mut out = Vec::with_capacity(bytes.len());
        let mut i = 0;
        while i < bytes.len() {
            if bytes[i] == b'%' && i + 2 < bytes.len() {
                if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3])
                    && let Ok(val) = u8::from_str_radix(hex, 16)
                {
                    out.push(val);
                    i += 3;
                    continue;
                }
            } else if bytes[i] == b'+' {
                out.push(b' ');
                i += 1;
                continue;
            }
            out.push(bytes[i]);
            i += 1;
        }
        String::from_utf8_lossy(&out).into_owned()
    }
}
