//! Webseidon Linux Desktop: Free Apache-2.0 Tauri 2 OS perimeter for Ubuntu & Linux.
//! Thin Rust bridge registering `tauri-plugin-character-kit` for shared PKCE OAuth,
//! GitHub Device Flow, Keyring allowlist, SHA-256 Wax Seal approvals, SSRF guard, state,
//! and file saves, plus Webseidon-specific source-bound `cf_deploy_site`, `cf_rollback_site`,
//! `gh_create_and_seed_repo`, `auth_session_status`, and `gh_check_permissions`.

mod artifact;
mod cloudflare;
mod github;
mod state;

use character_kit_core::oauth;
use serde::Serialize;
use std::{future::Future, path::Path, sync::Mutex};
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

#[allow(clippy::too_many_arguments)]
async fn execute_verified_publish<F, Fut>(
    http: &reqwest::Client,
    cf_base: &str,
    cf_bearer: impl Fn() -> Result<String, String>,
    gh_base: &str,
    gh_bearer: impl Fn() -> Result<String, String>,
    data_dir: &Path,
    account_id: &str,
    script_name: &str,
    artifact_json: &str,
    expected_artifact_digest: &str,
    allow_overwrite: bool,
    approve: F,
) -> Result<String, String>
where
    F: FnOnce(serde_json::Value) -> Fut,
    Fut: Future<Output = Result<(), String>>,
{
    let clean_account = cloudflare::validate_account_id(account_id).map_err(|e| e.to_string())?.to_owned();
    let clean_script = cloudflare::validate_script_name(script_name).map_err(|e| e.to_string())?;
    let validated = artifact::validate_artifact_json(artifact_json, expected_artifact_digest)?;
    if artifact_json.len() > artifact::MAX_HISTORY_ARTIFACT_BYTES {
        return Err(format!(
            "Artifact exceeds {} byte rollback archive cap",
            artifact::MAX_HISTORY_ARTIFACT_BYTES
        ));
    }

    let gh_tok = gh_bearer()?;
    github::verify_branch_head(
        http,
        gh_base,
        &gh_tok,
        &validated.manifest.source.owner,
        &validated.manifest.source.repo,
        &validated.manifest.source.branch,
        &validated.manifest.source.commit_sha,
    )
    .await?;

    let bearer = cf_bearer()?;
    let client = cloudflare::Client { http, base: cf_base, bearer: &bearer };
    let exists = client.script_exists(&clean_account, &clean_script).await.map_err(|e| e.to_string())?;
    if exists && !allow_overwrite {
        return Err(format!(
            "Worker '{clean_script}' already exists on this Cloudflare account. Check Replace existing live Worker or pick a new name."
        ));
    }

    let native_approval = validated.approval_summary(&clean_account, &clean_script, exists, "publish", None);
    approve(native_approval).await?;

    // Re-verify GitHub branch HEAD and overwrite TOCTOU guard immediately after approval.
    let fresh_gh_tok = gh_bearer()?;
    github::verify_branch_head(
        http,
        gh_base,
        &fresh_gh_tok,
        &validated.manifest.source.owner,
        &validated.manifest.source.repo,
        &validated.manifest.source.branch,
        &validated.manifest.source.commit_sha,
    )
    .await?;

    let fresh_bearer = cf_bearer()?;
    let fresh_client = cloudflare::Client { http, base: cf_base, bearer: &fresh_bearer };
    let recheck_exists = fresh_client
        .script_exists(&clean_account, &clean_script)
        .await
        .map_err(|e| e.to_string())?;
    if (!allow_overwrite && recheck_exists) || (!exists && recheck_exists) {
        return Err(format!(
            "Worker '{clean_script}' was created while approval was open. Pick a new name or re-run approval to confirm replacing the live Worker."
        ));
    }

    let url = fresh_client
        .deploy_artifact(&clean_account, &clean_script, &validated)
        .await
        .map_err(|e| e.to_string())?;
    artifact::record_deployment(data_dir, &clean_account, &clean_script, &url, &validated, artifact_json)?;
    Ok(url)
}

#[allow(clippy::too_many_arguments)]
async fn execute_verified_rollback<F, Fut>(
    http: &reqwest::Client,
    cf_base: &str,
    cf_bearer: impl Fn() -> Result<String, String>,
    data_dir: &Path,
    account_id: &str,
    script_name: &str,
    deployment_id: &str,
    approve: F,
) -> Result<String, String>
where
    F: FnOnce(serde_json::Value) -> Fut,
    Fut: Future<Output = Result<(), String>>,
{
    let clean_account = cloudflare::validate_account_id(account_id).map_err(|e| e.to_string())?.to_owned();
    let clean_script = cloudflare::validate_script_name(script_name).map_err(|e| e.to_string())?;
    let (record, validated) =
        artifact::load_rollback_target(data_dir, &clean_account, &clean_script, deployment_id)?;

    let bearer = cf_bearer()?;
    let client = cloudflare::Client { http, base: cf_base, bearer: &bearer };
    let exists = client.script_exists(&clean_account, &clean_script).await.map_err(|e| e.to_string())?;
    let native_approval = validated.approval_summary(
        &clean_account,
        &clean_script,
        exists,
        "rollback",
        Some(&record.deployment_id),
    );
    approve(native_approval).await?;

    let fresh_bearer = cf_bearer()?;
    let fresh_client = cloudflare::Client { http, base: cf_base, bearer: &fresh_bearer };
    let url = fresh_client
        .deploy_artifact(&clean_account, &clean_script, &validated)
        .await
        .map_err(|e| e.to_string())?;
    artifact::record_deployment(
        data_dir,
        &clean_account,
        &clean_script,
        &url,
        &validated,
        &record.artifact_json,
    )?;
    Ok(url)
}

#[tauri::command]
async fn cf_deploy_site(
    app: AppHandle,
    account_id: String,
    script_name: String,
    artifact_json: String,
    expected_artifact_digest: String,
    allow_overwrite: Option<bool>,
    state: State<'_, PluginState>,
) -> Result<String, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let state_ref = &*state;
    let app_ref = &app;
    execute_verified_publish(
        &state_ref.http,
        cloudflare::API,
        || state_ref.cf_bearer(),
        github::GITHUB_API,
        || state_ref.gh_bearer(),
        &data_dir,
        &account_id,
        &script_name,
        &artifact_json,
        &expected_artifact_digest,
        allow_overwrite.unwrap_or(false),
        |native_approval| async move {
            state_ref
                .request_approval(app_ref, "Approve Cloudflare Site Publish", &native_approval)
                .await
        },
    )
    .await
}

#[tauri::command]
async fn cf_rollback_site(
    app: AppHandle,
    account_id: String,
    script_name: String,
    deployment_id: String,
    state: State<'_, PluginState>,
) -> Result<String, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let state_ref = &*state;
    let app_ref = &app;
    execute_verified_rollback(
        &state_ref.http,
        cloudflare::API,
        || state_ref.cf_bearer(),
        &data_dir,
        &account_id,
        &script_name,
        &deployment_id,
        |native_approval| async move {
            state_ref
                .request_approval(app_ref, "Approve Cloudflare Site Rollback", &native_approval)
                .await
        },
    )
    .await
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
            cf_rollback_site,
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
        assert_eq!(cf.scope, "account-settings.read workers-scripts.admin d1.read d1.write artifacts.read artifacts.write");
        assert_eq!(cf.revoke_url.as_deref(), Some("https://dash.cloudflare.com/oauth2/revoke"));
        assert!(cfg.gh_client_id.as_deref().is_some_and(|id| id.starts_with("Iv")));

        assert_eq!(files::validate_save_name("Webseidon-Setup.zip", &["zip", "json"]).unwrap(), "Webseidon-Setup.zip");
        assert_eq!(files::validate_save_name("harbor.json", &["zip", "json"]).unwrap(), "harbor.json");
        for bad in ["../x.zip", "a/b.zip", "a\\b.zip", ".hidden.zip", "run.exe"] {
            assert!(files::validate_save_name(bad, &["zip", "json"]).is_err(), "{bad} should fail");
        }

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
            assert_eq!(q["scope"], "account-settings.read workers-scripts.admin d1.read d1.write artifacts.read artifacts.write");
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

    async fn read_mock_req(sock: &mut TcpStream) -> (String, String) {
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

    #[test]
    fn verified_publish_guards_stale_head_overwrite_toctou_and_rolls_back_exact_prior_artifact() {
        use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let acct = "0123456789abcdef0123456789abcdef";
            let commit_v1 = "1111111111111111111111111111111111111111";
            let commit_v2 = "2222222222222222222222222222222222222222";
            let dir = std::env::temp_dir().join(format!(
                "webseidon-pub-test-{}",
                SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
            ));
            std::fs::create_dir_all(&dir).unwrap();

            let (art_v1, dig_v1) = artifact::test_helpers::make_signed_artifact(
                commit_v1,
                b"<h1>Version 1 Real Site</h1>",
                Some(b"/*\n  X-Content-Type-Options: nosniff\n"),
                vec![("worker.mjs", "application/javascript+module", b"export default { v: 1 };")],
            );
            let (art_v2, dig_v2) = artifact::test_helpers::make_signed_artifact(
                commit_v2,
                b"<h1>Version 2 Real Site</h1>",
                Some(b"/*\n  X-Content-Type-Options: nosniff\n"),
                vec![("worker.mjs", "application/javascript+module", b"export default { v: 2 };")],
            );

            let gh_head = Arc::new(Mutex::new(commit_v1.to_owned()));
            let cf_exists = Arc::new(AtomicBool::new(false));
            let worker_puts = Arc::new(Mutex::new(Vec::<String>::new()));
            let put_count = Arc::new(AtomicUsize::new(0));

            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let base = format!("http://127.0.0.1:{port}");
            let gh_head_srv = gh_head.clone();
            let cf_exists_srv = cf_exists.clone();
            let puts_srv = worker_puts.clone();
            let put_count_srv = put_count.clone();

            let server = tokio::spawn(async move {
                loop {
                    let Ok((mut sock, _)) = listener.accept().await else { break };
                    let (first, full) = read_mock_req(&mut sock).await;
                    let (status, body) = if first.contains("/git/ref/heads/") {
                        let sha = gh_head_srv.lock().unwrap().clone();
                        ("200 OK", format!(r#"{{"ref":"refs/heads/main","object":{{"type":"commit","sha":"{sha}"}}}}"#))
                    } else if first.starts_with("GET ") && first.contains("/settings") {
                        if cf_exists_srv.load(Ordering::SeqCst) {
                            ("200 OK", String::from(r#"{"success":true,"result":{}}"#))
                        } else {
                            ("404 Not Found", String::from(r#"{"success":false,"errors":[{"code":10007,"message":"Not found"}]}"#))
                        }
                    } else if first.starts_with("GET ") && first.contains("/workers/subdomain") {
                        ("200 OK", String::from(r#"{"success":true,"result":{"subdomain":"co-test"}}"#))
                    } else if first.contains("/assets-upload-session") {
                        ("200 OK", String::from(r#"{"success":true,"result":{"jwt":"assets_jwt","buckets":[]}}"#))
                    } else if first.starts_with("PUT ") && first.contains("/workers/scripts/") {
                        put_count_srv.fetch_add(1, Ordering::SeqCst);
                        puts_srv.lock().unwrap().push(full);
                        ("200 OK", String::from(r#"{"success":true,"result":{"id":"ok"}}"#))
                    } else if first.starts_with("POST ") && first.contains("/subdomain") {
                        ("200 OK", String::from(r#"{"success":true,"result":{"enabled":true}}"#))
                    } else {
                        ("500 Internal Server Error", String::from(r#"{"success":false}"#))
                    };
                    let resp = format!(
                        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    );
                    let _ = sock.write_all(resp.as_bytes()).await;
                }
            });

            let http = reqwest::Client::new();

            // 1. Stale GitHub HEAD before approval fails closed with zero Worker PUTs.
            *gh_head.lock().unwrap() = commit_v2.to_owned();
            assert!(
                execute_verified_publish(
                    &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                    &dir, acct, "my-site", &art_v1, &dig_v1, false,
                    |_| async { panic!("approval must not open on stale source HEAD"); },
                )
                .await
                .is_err()
            );
            assert_eq!(put_count.load(Ordering::SeqCst), 0);

            // 2. Concurrent commit pushed while approval is open fails closed with zero Worker PUTs.
            *gh_head.lock().unwrap() = commit_v1.to_owned();
            let gh_head_hook = gh_head.clone();
            let dig_v1_check = dig_v1.clone();
            let err_race = execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &art_v1, &dig_v1, false,
                |summary| async move {
                    assert_eq!(summary["sourceCommitSha"], commit_v1);
                    assert_eq!(summary["artifactDigest"], dig_v1_check);
                    *gh_head_hook.lock().unwrap() = commit_v2.to_owned();
                    Ok(())
                },
            )
            .await
            .unwrap_err();
            assert!(err_race.contains("Stale source commit"));
            assert_eq!(put_count.load(Ordering::SeqCst), 0);

            // 3. Overwrite TOCTOU: Worker created while approval open refuses even when allow_overwrite=true
            // because the modal showed replacesExistingLiveWorker=false.
            *gh_head.lock().unwrap() = commit_v1.to_owned();
            let cf_exists_hook = cf_exists.clone();
            let err_ov = execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &art_v1, &dig_v1, false,
                |_| async move {
                    cf_exists_hook.store(true, Ordering::SeqCst);
                    Ok(())
                },
            )
            .await
            .unwrap_err();
            assert!(err_ov.contains("created while approval was open"));
            assert_eq!(put_count.load(Ordering::SeqCst), 0);

            cf_exists.store(false, Ordering::SeqCst);
            let cf_exists_hook2 = cf_exists.clone();
            let err_ov_allow = execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &art_v1, &dig_v1, true,
                |summary| async move {
                    assert_eq!(summary["replacesExistingLiveWorker"], false);
                    cf_exists_hook2.store(true, Ordering::SeqCst);
                    Ok(())
                },
            )
            .await
            .unwrap_err();
            assert!(err_ov_allow.contains("created while approval was open"));
            assert_eq!(put_count.load(Ordering::SeqCst), 0);

            // 3b. Oversized artifact (> MAX_HISTORY_ARTIFACT_BYTES) fails closed BEFORE approval opens.
            let mut oversized = art_v1.clone();
            oversized.extend(std::iter::repeat_n(' ', artifact::MAX_HISTORY_ARTIFACT_BYTES));
            let err_cap = execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &oversized, &dig_v1, false,
                |_| async { panic!("approval must not open when artifact exceeds rollback archive cap"); },
            )
            .await
            .unwrap_err();
            assert!(err_cap.contains("rollback archive cap"));
            assert_eq!(put_count.load(Ordering::SeqCst), 0);

            // 4. First publish v1 succeeds and archives deployment history.
            cf_exists.store(false, Ordering::SeqCst);
            let url1 = execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &art_v1, &dig_v1, false,
                |summary| async move {
                    assert_eq!(summary["action"], "publish");
                    assert_eq!(summary["replacesExistingLiveWorker"], false);
                    Ok(())
                },
            )
            .await
            .unwrap();
            assert_eq!(url1, "https://my-site.co-test.workers.dev");
            let dep_v1 = artifact::load_deployment_history(&dir, acct, "my-site").unwrap()[0].deployment_id.clone();
            assert!(worker_puts.lock().unwrap()[0].contains("v: 1"));
            assert!(worker_puts.lock().unwrap()[0].contains("\"_headers\":\"/*\\n  X-Content-Type-Options: nosniff\\n\""));

            // 5. Same-site update v2 fails without allow_overwrite, succeeds with allow_overwrite=true.
            cf_exists.store(true, Ordering::SeqCst);
            *gh_head.lock().unwrap() = commit_v2.to_owned();
            assert!(
                execute_verified_publish(
                    &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                    &dir, acct, "my-site", &art_v2, &dig_v2, false,
                    |_| async { panic!("must fail before approval when allow_overwrite=false"); },
                )
                .await
                .is_err()
            );
            execute_verified_publish(
                &http, &base, || Ok(String::from("cf")), &base, || Ok(String::from("gh")),
                &dir, acct, "my-site", &art_v2, &dig_v2, true,
                |summary| async move {
                    assert_eq!(summary["replacesExistingLiveWorker"], true);
                    assert_eq!(summary["sourceCommitSha"], commit_v2);
                    Ok(())
                },
            )
            .await
            .unwrap();
            assert!(worker_puts.lock().unwrap()[1].contains("v: 2"));

            // 6. Explicit rollback republishes exact archived v1 artifact bytes with fresh native approval.
            let dep_v1_check = dep_v1.clone();
            let dig_v1_rb = dig_v1.clone();
            let rb_url = execute_verified_rollback(
                &http, &base, || Ok(String::from("cf")), &dir, acct, "my-site", &dep_v1,
                |summary| async move {
                    assert_eq!(summary["action"], "rollback");
                    assert_eq!(summary["deploymentId"], dep_v1_check);
                    assert_eq!(summary["sourceCommitSha"], commit_v1);
                    assert_eq!(summary["artifactDigest"], dig_v1_rb);
                    Ok(())
                },
            )
            .await
            .unwrap();
            assert_eq!(rb_url, "https://my-site.co-test.workers.dev");
            assert!(worker_puts.lock().unwrap()[2].contains("v: 1"));
            assert!(worker_puts.lock().unwrap()[2].contains("\"_headers\":\"/*\\n  X-Content-Type-Options: nosniff\\n\""));
            assert_eq!(put_count.load(Ordering::SeqCst), 3);

            server.abort();
            let _ = std::fs::remove_dir_all(&dir);
        });
    }
}
