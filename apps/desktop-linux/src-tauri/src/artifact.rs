//! Native source-bound `PublishArtifact` validation, canonical SHA-256 verification,
//! authoritative approval summary generation, and atomic deployment history storage.
//!
//! Reuses `character_kit_core::bundle::{sha256_hex, canonical_sha256, constant_time_eq}`
//! and `character_kit_core::github` validators without importing `sha2` directly.

use std::{
    collections::HashSet,
    fs::{self, OpenOptions},
    io::{self, Read},
    path::{Component, Path, PathBuf},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use base64::{Engine as _, engine::general_purpose::STANDARD};
use character_kit_core::{
    bundle::{canonical_sha256, constant_time_eq, sha256_hex},
    cloudflare::{validate_account_id, validate_script_name},
    github as core_gh,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

pub const ARTIFACT_SCHEMA_VERSION: u32 = 1;
pub const REQUIRED_RUN_WORKER_FIRST: [&str; 2] = ["/mcp", "/api/*"];

pub const MAX_ARTIFACT_JSON_BYTES: usize = 64 * 1024 * 1024;
pub const MAX_WORKER_MODULES: usize = 64;
pub const MAX_WORKER_MODULE_BYTES: usize = 5 * 1024 * 1024;
pub const MAX_WORKER_TOTAL_BYTES: usize = 10 * 1024 * 1024;
pub const MAX_ASSETS: usize = 256;
pub const MAX_ASSET_BYTES: usize = 25 * 1024 * 1024;
pub const MAX_ASSET_TOTAL_BYTES: usize = 50 * 1024 * 1024;

pub const DEPLOYMENTS_DIR: &str = "deployments";
pub const MAX_HISTORY_RECORDS: usize = 5;
pub const MAX_HISTORY_ARTIFACT_BYTES: usize = 16 * 1024 * 1024;
pub const MAX_HISTORY_FILE_BYTES: usize = 64 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArtifactSource {
    pub owner: String,
    pub repo: String,
    pub branch: String,
    pub commit_sha: String,
    #[serde(default)]
    pub lockfile_sha256: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArtifactConfig {
    pub compatibility_date: String,
    #[serde(default)]
    pub compatibility_flags: Vec<String>,
    pub run_worker_first: Vec<String>,
    pub paid_bindings: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArtifactEntry {
    pub path: String,
    pub content_type: String,
    pub size: usize,
    pub sha256: String,
    pub base64: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PublishArtifact {
    pub schema_version: u32,
    pub source: ArtifactSource,
    pub config: ArtifactConfig,
    pub main_module: String,
    pub worker_modules: Vec<ArtifactEntry>,
    pub assets: Vec<ArtifactEntry>,
    #[serde(default)]
    pub headers_sha256: Option<String>,
    pub artifact_digest: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DecodedEntry {
    pub path: String,
    pub content_type: String,
    pub sha256: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ValidatedArtifact {
    pub manifest: PublishArtifact,
    pub worker_modules: Vec<DecodedEntry>,
    pub assets: Vec<DecodedEntry>,
    pub total_worker_bytes: usize,
    pub total_asset_bytes: usize,
    pub computed_digest: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeploymentRecord {
    pub deployment_id: String,
    pub deployed_at_iso: String,
    pub account_id: String,
    pub script_name: String,
    pub url: String,
    pub source_commit_sha: String,
    pub artifact_digest: String,
    pub artifact_json: String,
}

fn is_lower_hex(value: &str, len: usize) -> bool {
    value.len() == len && value.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

pub fn validate_commit_sha(sha: &str) -> Result<String, String> {
    if !is_lower_hex(sha, 40) {
        return Err(String::from("Source commitSha must be 40 lowercase hex characters"));
    }
    Ok(sha.to_owned())
}

pub fn validate_digest_hex(digest: &str, label: &str) -> Result<String, String> {
    if !is_lower_hex(digest, 64) {
        return Err(format!("{label} must be 64 lowercase hex characters"));
    }
    Ok(digest.to_owned())
}

pub fn validate_deployment_id(id: &str) -> Result<String, String> {
    let trimmed = id.trim();
    if trimmed.is_empty()
        || trimmed.len() > 80
        || !trimmed.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return Err(String::from("Invalid deployment ID"));
    }
    Ok(trimmed.to_owned())
}

fn validate_compat_date(date: &str) -> Result<(), String> {
    let b = date.as_bytes();
    let ok = b.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && b.iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit());
    if !ok {
        return Err(String::from("Invalid compatibilityDate (expected YYYY-MM-DD)"));
    }
    Ok(())
}

fn validate_module_path(path: &str) -> Result<(), String> {
    if path.is_empty()
        || path.len() > 128
        || path.starts_with('/')
        || path.starts_with('.')
        || path.contains('\\')
        || path.contains("..")
        || path.contains("//")
        || path.chars().any(|c| c == '\0' || c.is_control() || c == '"')
        || path
            .split('/')
            .any(|seg| seg.is_empty() || seg == "." || seg == ".." || seg.eq_ignore_ascii_case(".git"))
    {
        return Err(format!("Unsafe Worker module path: {path}"));
    }
    Ok(())
}

fn validate_module_content_type(ct: &str, path: &str) -> Result<(), String> {
    match ct {
        "application/javascript+module" if path.ends_with(".mjs") || path.ends_with(".js") => Ok(()),
        "application/json" if path.ends_with(".json") => Ok(()),
        _ => Err(format!("Unsupported Worker module contentType '{ct}' for '{path}'")),
    }
}

fn validate_asset_path(path: &str) -> Result<(), String> {
    if !path.starts_with('/')
        || path.len() > 512
        || path.contains('\\')
        || path.contains("//")
        || path.chars().any(|c| c == '\0' || c.is_control() || c == '"')
        || path[1..]
            .split('/')
            .any(|seg| seg.is_empty() || seg == "." || seg == ".." || seg.eq_ignore_ascii_case(".git"))
    {
        return Err(format!("Unsafe static asset path: {path}"));
    }
    Ok(())
}

fn validate_asset_content_type(ct: &str, path: &str) -> Result<(), String> {
    let trimmed = ct.trim();
    if trimmed.is_empty()
        || !trimmed.contains('/')
        || trimmed.chars().any(|c| c.is_control() || c == '\r' || c == '\n')
    {
        return Err(format!("Invalid contentType for static asset '{path}'"));
    }
    Ok(())
}

/// Computes the canonical SHA-256 digest matching `packages/cli/artifact.ts`.
pub fn compute_artifact_digest(artifact: &PublishArtifact) -> String {
    let payload = json!({
        "schemaVersion": artifact.schema_version,
        "source": {
            "owner": artifact.source.owner,
            "repo": artifact.source.repo,
            "branch": artifact.source.branch,
            "commitSha": artifact.source.commit_sha,
            "lockfileSha256": artifact.source.lockfile_sha256,
        },
        "config": {
            "compatibilityDate": artifact.config.compatibility_date,
            "compatibilityFlags": artifact.config.compatibility_flags,
            "runWorkerFirst": artifact.config.run_worker_first,
            "paidBindings": artifact.config.paid_bindings,
        },
        "mainModule": artifact.main_module,
        "workerModules": artifact.worker_modules.iter().map(|m| json!({
            "path": m.path,
            "contentType": m.content_type,
            "size": m.size,
            "sha256": m.sha256.to_ascii_lowercase(),
        })).collect::<Vec<_>>(),
        "assets": artifact.assets.iter().map(|a| json!({
            "path": a.path,
            "contentType": a.content_type,
            "size": a.size,
            "sha256": a.sha256.to_ascii_lowercase(),
        })).collect::<Vec<_>>(),
        "headersSha256": artifact.headers_sha256.as_deref().map(str::to_ascii_lowercase),
    });
    canonical_sha256(&payload)
}

/// Parses and cryptographically verifies a `PublishArtifact` against `expected_digest`.
pub fn validate_artifact_json(
    artifact_json: &str,
    expected_digest: &str,
) -> Result<ValidatedArtifact, String> {
    if artifact_json.len() > MAX_ARTIFACT_JSON_BYTES {
        return Err(String::from("Publish artifact JSON exceeds size limit"));
    }
    let clean_expected = validate_digest_hex(expected_digest.trim(), "expectedArtifactDigest")?;
    let manifest: PublishArtifact = serde_json::from_str(artifact_json)
        .map_err(|e| format!("Invalid PublishArtifact JSON: {e}"))?;

    if manifest.schema_version != ARTIFACT_SCHEMA_VERSION {
        return Err(format!(
            "Unsupported PublishArtifact schemaVersion {} (expected {ARTIFACT_SCHEMA_VERSION})",
            manifest.schema_version
        ));
    }
    core_gh::validate_org_name(&manifest.source.owner).map_err(|e| e.to_string())?;
    core_gh::validate_repo_name(&manifest.source.repo).map_err(|e| e.to_string())?;
    core_gh::validate_branch_name(&manifest.source.branch).map_err(|e| e.to_string())?;
    validate_commit_sha(&manifest.source.commit_sha)?;
    if let Some(ref lock_sha) = manifest.source.lockfile_sha256 {
        validate_digest_hex(lock_sha, "source.lockfileSha256")?;
    }

    validate_compat_date(&manifest.config.compatibility_date)?;
    for flag in &manifest.config.compatibility_flags {
        if flag.trim().is_empty() || flag.chars().any(|c| c.is_control() || c.is_whitespace()) {
            return Err(format!("Invalid compatibility flag: {flag}"));
        }
    }
    if manifest.config.run_worker_first.len() != REQUIRED_RUN_WORKER_FIRST.len()
        || manifest.config.run_worker_first[0] != REQUIRED_RUN_WORKER_FIRST[0]
        || manifest.config.run_worker_first[1] != REQUIRED_RUN_WORKER_FIRST[1]
    {
        return Err(String::from(
            "Artifact config.runWorkerFirst must strictly equal [\"/mcp\", \"/api/*\"]",
        ));
    }
    if !manifest.config.paid_bindings.is_empty() {
        return Err(String::from(
            "Artifact includes unauthorized paid bindings; publish refused",
        ));
    }

    validate_module_path(&manifest.main_module)?;
    if manifest.worker_modules.is_empty() || manifest.worker_modules.len() > MAX_WORKER_MODULES {
        return Err(format!(
            "Artifact must include between 1 and {MAX_WORKER_MODULES} Worker modules"
        ));
    }

    let mut seen_modules = HashSet::with_capacity(manifest.worker_modules.len());
    let mut decoded_modules = Vec::with_capacity(manifest.worker_modules.len());
    let mut total_worker_bytes = 0usize;
    let mut has_main = false;

    for entry in &manifest.worker_modules {
        validate_module_path(&entry.path)?;
        validate_module_content_type(&entry.content_type, &entry.path)?;
        if !seen_modules.insert(entry.path.as_str()) {
            return Err(format!("Duplicate Worker module path: {}", entry.path));
        }
        if entry.path == manifest.main_module {
            has_main = true;
        }
        let expected_sha = validate_digest_hex(&entry.sha256, "worker module sha256")?;
        let bytes = STANDARD
            .decode(entry.base64.trim())
            .map_err(|_| format!("Invalid base64 for Worker module '{}'", entry.path))?;
        if bytes.len() != entry.size {
            return Err(format!("Byte size mismatch for Worker module '{}'", entry.path));
        }
        if bytes.len() > MAX_WORKER_MODULE_BYTES {
            return Err(format!("Worker module '{}' exceeds size limit", entry.path));
        }
        total_worker_bytes = total_worker_bytes
            .checked_add(bytes.len())
            .filter(|n| *n <= MAX_WORKER_TOTAL_BYTES)
            .ok_or_else(|| String::from("Total Worker modules exceed size limit"))?;
        let actual_sha = sha256_hex(&bytes);
        if !constant_time_eq(&actual_sha, &expected_sha) {
            return Err(format!("SHA-256 mismatch for Worker module '{}'", entry.path));
        }
        decoded_modules.push(DecodedEntry {
            path: entry.path.clone(),
            content_type: entry.content_type.clone(),
            sha256: actual_sha,
            bytes,
        });
    }
    if !has_main {
        return Err(format!(
            "Artifact mainModule '{}' not present in workerModules",
            manifest.main_module
        ));
    }

    if manifest.assets.is_empty() || manifest.assets.len() > MAX_ASSETS {
        return Err(format!("Artifact must include between 1 and {MAX_ASSETS} static assets"));
    }

    let mut seen_assets = HashSet::with_capacity(manifest.assets.len());
    let mut decoded_assets = Vec::with_capacity(manifest.assets.len());
    let mut total_asset_bytes = 0usize;
    let mut has_index = false;
    let mut actual_headers_sha: Option<String> = None;

    for entry in &manifest.assets {
        validate_asset_path(&entry.path)?;
        validate_asset_content_type(&entry.content_type, &entry.path)?;
        if !seen_assets.insert(entry.path.as_str()) {
            return Err(format!("Duplicate static asset path: {}", entry.path));
        }
        let expected_sha = validate_digest_hex(&entry.sha256, "static asset sha256")?;
        let bytes = STANDARD
            .decode(entry.base64.trim())
            .map_err(|_| format!("Invalid base64 for static asset '{}'", entry.path))?;
        if bytes.len() != entry.size {
            return Err(format!("Byte size mismatch for static asset '{}'", entry.path));
        }
        if bytes.len() > MAX_ASSET_BYTES {
            return Err(format!("Static asset '{}' exceeds size limit", entry.path));
        }
        total_asset_bytes = total_asset_bytes
            .checked_add(bytes.len())
            .filter(|n| *n <= MAX_ASSET_TOTAL_BYTES)
            .ok_or_else(|| String::from("Total static assets exceed size limit"))?;
        let actual_sha = sha256_hex(&bytes);
        if !constant_time_eq(&actual_sha, &expected_sha) {
            return Err(format!("SHA-256 mismatch for static asset '{}'", entry.path));
        }
        if entry.path == "/index.html" {
            has_index = true;
        }
        if entry.path == "/_headers" {
            actual_headers_sha = Some(actual_sha.clone());
        }
        decoded_assets.push(DecodedEntry {
            path: entry.path.clone(),
            content_type: entry.content_type.clone(),
            sha256: actual_sha,
            bytes,
        });
    }
    if !has_index {
        return Err(String::from("Artifact is missing required /index.html asset"));
    }

    if let Some(item) = manifest.assets.iter().find(|a| a.path == "/_headers") {
        let bytes = decoded_assets
            .iter()
            .find(|a| a.path == "/_headers")
            .map(|a| a.bytes.as_slice())
            .unwrap_or(&[]);
        if std::str::from_utf8(bytes).is_err() {
            return Err(format!("Static asset '{}' must be valid UTF-8", item.path));
        }
    }

    match (&manifest.headers_sha256, &actual_headers_sha) {
        (Some(declared), Some(actual)) => {
            let clean_declared = validate_digest_hex(declared, "headersSha256")?;
            if !constant_time_eq(&clean_declared, actual) {
                return Err(String::from("Artifact headersSha256 does not match /_headers bytes"));
            }
        }
        (Some(_), None) => {
            return Err(String::from("Artifact declares headersSha256 but /_headers is missing"));
        }
        (None, Some(_)) => {
            return Err(String::from("Artifact includes /_headers but headersSha256 is missing"));
        }
        (None, None) => {}
    }

    let manifest_digest = validate_digest_hex(&manifest.artifact_digest, "artifactDigest")?;
    let computed_digest = compute_artifact_digest(&manifest);
    if !constant_time_eq(&computed_digest, &manifest_digest) {
        return Err(String::from("Artifact digest does not match manifest contents"));
    }
    if !constant_time_eq(&computed_digest, &clean_expected) {
        return Err(String::from(
            "Artifact digest does not match expectedArtifactDigest",
        ));
    }

    Ok(ValidatedArtifact {
        manifest,
        worker_modules: decoded_modules,
        assets: decoded_assets,
        total_worker_bytes,
        total_asset_bytes,
        computed_digest,
    })
}

impl ValidatedArtifact {
    /// Builds the authoritative Wax Seal approval JSON strictly in Rust.
    pub fn approval_summary(
        &self,
        account_id: &str,
        script_name: &str,
        replaces_existing_live_worker: bool,
        action: &str,
        deployment_id: Option<&str>,
    ) -> Value {
        let mut obj = json!({
            "action": action,
            "accountId": account_id,
            "scriptName": script_name,
            "replacesExistingLiveWorker": replaces_existing_live_worker,
            "sourceOwner": self.manifest.source.owner,
            "sourceRepo": self.manifest.source.repo,
            "sourceBranch": self.manifest.source.branch,
            "sourceCommitSha": self.manifest.source.commit_sha,
            "lockfileSha256": self.manifest.source.lockfile_sha256,
            "artifactDigest": self.computed_digest,
            "workerModules": self.worker_modules.iter().map(|m| json!({
                "path": m.path,
                "sha256": m.sha256,
                "bytes": m.bytes.len(),
            })).collect::<Vec<_>>(),
            "headersSha256": self.manifest.headers_sha256,
            "assetCount": self.assets.len(),
            "totalAssetBytes": self.total_asset_bytes,
            "runWorkerFirst": REQUIRED_RUN_WORKER_FIRST,
            "paidBindings": [],
        });
        if let Some(dep_id) = deployment_id
            && let Some(map) = obj.as_object_mut()
        {
            map.insert(String::from("deploymentId"), Value::String(dep_id.to_owned()));
        }
        obj
    }
}

/// Formats the current UTC Unix timestamp as RFC 3339 (`YYYY-MM-DDTHH:MM:SSZ`) with zero extra crates.
pub fn format_utc_rfc3339(secs: u64) -> String {
    let days = (secs / 86_400) as i64;
    let sod = secs % 86_400;
    let hour = sod / 3_600;
    let min = (sod % 3_600) / 60;
    let sec = sod % 60;

    // Howard Hinnant's civil_from_days algorithm.
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if month <= 2 { y + 1 } else { y };
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{min:02}:{sec:02}Z")
}

fn history_dir(app_data_dir: &Path, account_id: &str) -> Result<PathBuf, String> {
    let clean_account = validate_account_id(account_id).map_err(|e| e.to_string())?;
    let path = app_data_dir.join(DEPLOYMENTS_DIR).join(clean_account);
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(String::from("Deployment history path escapes app data directory"));
        }
    }
    Ok(path)
}

fn history_path(
    app_data_dir: &Path,
    account_id: &str,
    script_name: &str,
) -> Result<PathBuf, String> {
    let clean_script = validate_script_name(script_name).map_err(|e| e.to_string())?;
    let path = history_dir(app_data_dir, account_id)?.join(format!("{clean_script}.json"));
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(String::from("Deployment history path escapes app data directory"));
        }
    }
    Ok(path)
}

fn reject_symlink(path: &Path) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.file_type().is_symlink() => {
            Err(format!("Refusing symlink path: {}", path.display()))
        }
        Ok(_) => Ok(()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Failed inspecting path {}: {e}", path.display())),
    }
}

pub fn load_deployment_history(
    app_data_dir: &Path,
    account_id: &str,
    script_name: &str,
) -> Result<Vec<DeploymentRecord>, String> {
    let path = history_path(app_data_dir, account_id, script_name)?;
    reject_symlink(app_data_dir)?;
    reject_symlink(&app_data_dir.join(DEPLOYMENTS_DIR))?;
    reject_symlink(&history_dir(app_data_dir, account_id)?)?;
    reject_symlink(&path)?;
    let file = match OpenOptions::new().read(true).open(&path) {
        Ok(f) => f,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(format!("Failed reading deployment history: {e}")),
    };
    let meta = file.metadata().map_err(|e| format!("Failed stating deployment history: {e}"))?;
    if !meta.is_file() {
        return Err(String::from("Deployment history path is not a regular file"));
    }
    if meta.len() > MAX_HISTORY_FILE_BYTES as u64 {
        return Err(String::from("Deployment history exceeds size limit"));
    }
    let mut buf = Vec::new();
    file.take((MAX_HISTORY_FILE_BYTES as u64) + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed reading deployment history: {e}"))?;
    if buf.len() > MAX_HISTORY_FILE_BYTES {
        return Err(String::from("Deployment history exceeds size limit"));
    }
    serde_json::from_slice::<Vec<DeploymentRecord>>(&buf)
        .map_err(|e| format!("Corrupt deployment history JSON: {e}"))
}

pub fn record_deployment(
    app_data_dir: &Path,
    account_id: &str,
    script_name: &str,
    url: &str,
    validated: &ValidatedArtifact,
    artifact_json: &str,
) -> Result<DeploymentRecord, String> {
    let clean_account = validate_account_id(account_id).map_err(|e| e.to_string())?.to_owned();
    let clean_script = validate_script_name(script_name).map_err(|e| e.to_string())?;
    if artifact_json.len() > MAX_HISTORY_ARTIFACT_BYTES {
        return Err(format!(
            "Artifact exceeds {MAX_HISTORY_ARTIFACT_BYTES} byte rollback archive cap"
        ));
    }
    reject_symlink(app_data_dir)?;
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or(Duration::ZERO);
    let short = &validated.computed_digest[..12];
    let record = DeploymentRecord {
        deployment_id: format!("dep-{}-{short}", now.as_millis()),
        deployed_at_iso: format_utc_rfc3339(now.as_secs()),
        account_id: clean_account.clone(),
        script_name: clean_script.clone(),
        url: url.to_owned(),
        source_commit_sha: validated.manifest.source.commit_sha.clone(),
        artifact_digest: validated.computed_digest.clone(),
        artifact_json: artifact_json.to_owned(),
    };

    let mut history = load_deployment_history(app_data_dir, &clean_account, &clean_script)?;
    history.insert(0, record.clone());
    history.truncate(MAX_HISTORY_RECORDS);

    let mut encoded = serde_json::to_vec(&history)
        .map_err(|e| format!("Failed serializing deployment history: {e}"))?;
    while encoded.len() > MAX_HISTORY_FILE_BYTES && history.len() > 1 {
        history.pop();
        encoded = serde_json::to_vec(&history)
            .map_err(|e| format!("Failed serializing deployment history: {e}"))?;
    }
    if encoded.len() > MAX_HISTORY_FILE_BYTES {
        return Err(String::from("Deployment record exceeds history file size cap"));
    }

    let path = history_path(app_data_dir, &clean_account, &clean_script)?;
    crate::state::write_atomic(&path, &encoded)?;
    Ok(record)
}

pub fn load_rollback_target(
    app_data_dir: &Path,
    account_id: &str,
    script_name: &str,
    deployment_id: &str,
) -> Result<(DeploymentRecord, ValidatedArtifact), String> {
    let clean_account = validate_account_id(account_id).map_err(|e| e.to_string())?;
    let clean_script = validate_script_name(script_name).map_err(|e| e.to_string())?;
    let clean_dep = validate_deployment_id(deployment_id)?;
    let history = load_deployment_history(app_data_dir, clean_account, &clean_script)?;
    let record = history
        .into_iter()
        .find(|r| r.deployment_id == clean_dep)
        .ok_or_else(|| format!("Deployment '{clean_dep}' not found for '{clean_script}'"))?;
    if record.account_id != clean_account || record.script_name != clean_script {
        return Err(String::from(
            "Archived deployment does not match requested Cloudflare account or Worker script",
        ));
    }
    let validated = validate_artifact_json(&record.artifact_json, &record.artifact_digest)?;
    Ok((record, validated))
}

#[cfg(test)]
pub mod test_helpers {
    use super::*;

    pub fn make_signed_artifact(
        commit_sha: &str,
        index_html: &[u8],
        headers: Option<&[u8]>,
        worker_modules: Vec<(&str, &str, &[u8])>,
    ) -> (String, String) {
        let mut modules = Vec::new();
        for (path, ct, raw) in worker_modules {
            modules.push(ArtifactEntry {
                path: path.to_owned(),
                content_type: ct.to_owned(),
                size: raw.len(),
                sha256: sha256_hex(raw),
                base64: STANDARD.encode(raw),
            });
        }
        let mut assets = Vec::new();
        let headers_sha = headers.map(|h| {
            let s = sha256_hex(h);
            assets.push(ArtifactEntry {
                path: String::from("/_headers"),
                content_type: String::from("text/plain; charset=utf-8"),
                size: h.len(),
                sha256: s.clone(),
                base64: STANDARD.encode(h),
            });
            s
        });
        assets.push(ArtifactEntry {
            path: String::from("/index.html"),
            content_type: String::from("text/html; charset=utf-8"),
            size: index_html.len(),
            sha256: sha256_hex(index_html),
            base64: STANDARD.encode(index_html),
        });
        assets.sort_by(|a, b| a.path.cmp(&b.path));
        modules.sort_by(|a, b| a.path.cmp(&b.path));

        let mut manifest = PublishArtifact {
            schema_version: ARTIFACT_SCHEMA_VERSION,
            source: ArtifactSource {
                owner: String::from("colorado-startups"),
                repo: String::from("my-site"),
                branch: String::from("main"),
                commit_sha: commit_sha.to_owned(),
                lockfile_sha256: Some(sha256_hex(b"{}")),
            },
            config: ArtifactConfig {
                compatibility_date: String::from("2026-12-01"),
                compatibility_flags: vec![String::from("webcrypto_modern_algorithms")],
                run_worker_first: vec![String::from("/mcp"), String::from("/api/*")],
                paid_bindings: Vec::new(),
            },
            main_module: String::from("worker.mjs"),
            worker_modules: modules,
            assets,
            headers_sha256: headers_sha,
            artifact_digest: String::new(),
        };
        let digest = compute_artifact_digest(&manifest);
        manifest.artifact_digest = digest.clone();
        (serde_json::to_string(&manifest).unwrap(), digest)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const COMMIT_A: &str = "0123456789abcdef0123456789abcdef01234567";
    const ACCT: &str = "0123456789abcdef0123456789abcdef";

    fn sample_json() -> (String, String) {
        test_helpers::make_signed_artifact(
            COMMIT_A,
            b"<!doctype html><html><body><h1>Real Site</h1></body></html>",
            Some(b"/*\n  X-Content-Type-Options: nosniff\n"),
            vec![
                ("worker.mjs", "application/javascript+module", b"import h from './harbor.json'; export default { fetch() { return new Response(h.siteName); } };"),
                ("harbor.json", "application/json", b"{\"siteName\":\"my-site\"}"),
            ],
        )
    }

    #[test]
    fn valid_artifact_verifies_and_builds_authoritative_native_approval_summary() {
        let (raw, digest) = sample_json();
        let validated = validate_artifact_json(&raw, &digest).unwrap();
        assert_eq!(validated.worker_modules.len(), 2);
        assert_eq!(validated.assets.len(), 2);
        assert_eq!(validated.computed_digest, digest);

        let summary = validated.approval_summary(ACCT, "my-site", true, "publish", None);
        assert_eq!(summary["accountId"], ACCT);
        assert_eq!(summary["scriptName"], "my-site");
        assert_eq!(summary["replacesExistingLiveWorker"], true);
        assert_eq!(summary["sourceCommitSha"], COMMIT_A);
        assert_eq!(summary["artifactDigest"], digest);
        assert_eq!(summary["runWorkerFirst"], json!(["/mcp", "/api/*"]));
        assert_eq!(summary["paidBindings"], json!([]));
        assert_eq!(summary["assetCount"], 2);
        assert_eq!(summary["workerModules"].as_array().unwrap().len(), 2);
        assert!(summary["headersSha256"].as_str().unwrap().len() == 64);
    }

    #[test]
    fn tampered_bytes_digest_policy_and_paths_all_fail_closed() {
        let (raw, digest) = sample_json();

        // Wrong expected digest
        assert!(validate_artifact_json(&raw, &"0".repeat(64)).is_err());

        // Tampered asset bytes with stale sha256
        let mut v: Value = serde_json::from_str(&raw).unwrap();
        v["assets"][1]["base64"] = Value::String(STANDARD.encode(b"<h1>EVIL</h1>"));
        assert!(validate_artifact_json(&v.to_string(), &digest).is_err());

        // Widened run_worker_first
        let mut bad_rwf: Value = serde_json::from_str(&raw).unwrap();
        bad_rwf["config"]["runWorkerFirst"] = json!(true);
        assert!(validate_artifact_json(&bad_rwf.to_string(), &digest).is_err());

        let mut extra_rwf: Value = serde_json::from_str(&raw).unwrap();
        extra_rwf["config"]["runWorkerFirst"] = json!(["/mcp", "/api/*", "/*"]);
        assert!(validate_artifact_json(&extra_rwf.to_string(), &digest).is_err());

        // Paid binding smuggled in
        let mut bad_paid: Value = serde_json::from_str(&raw).unwrap();
        bad_paid["config"]["paidBindings"] = json!(["r2_buckets"]);
        assert!(validate_artifact_json(&bad_paid.to_string(), &digest).is_err());

        // Unknown top-level field (e.g. raw bindings injection)
        let mut bad_extra: Value = serde_json::from_str(&raw).unwrap();
        bad_extra["r2_buckets"] = json!([]);
        assert!(validate_artifact_json(&bad_extra.to_string(), &digest).is_err());

        // Uppercase commit SHA rejected
        let mut upper_sha: Value = serde_json::from_str(&raw).unwrap();
        upper_sha["source"]["commitSha"] = Value::String(COMMIT_A.to_ascii_uppercase());
        assert!(validate_artifact_json(&upper_sha.to_string(), &digest).is_err());

        // Missing /index.html rejected even with matching recomputed digest
        let mut no_index: PublishArtifact = serde_json::from_str(&raw).unwrap();
        no_index.assets.retain(|a| a.path != "/index.html");
        let no_index_digest = compute_artifact_digest(&no_index);
        no_index.artifact_digest = no_index_digest.clone();
        assert!(validate_artifact_json(&serde_json::to_string(&no_index).unwrap(), &no_index_digest).is_err());

        // Path traversal in module path rejected
        let mut bad_mod: PublishArtifact = serde_json::from_str(&raw).unwrap();
        bad_mod.worker_modules[0].path = String::from("../evil.json");
        let bad_mod_digest = compute_artifact_digest(&bad_mod);
        bad_mod.artifact_digest = bad_mod_digest.clone();
        assert!(validate_artifact_json(&serde_json::to_string(&bad_mod).unwrap(), &bad_mod_digest).is_err());
    }

    #[test]
    fn deployment_history_isolates_accounts_caps_per_account_and_fails_closed() {
        let acct_b = "fedcba9876543210fedcba9876543210";
        let dir = std::env::temp_dir().join(format!(
            "webseidon-art-hist-{}",
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        let (raw1, digest1) = sample_json();
        let v1 = validate_artifact_json(&raw1, &digest1).unwrap();
        let rec1 = record_deployment(&dir, ACCT, "my-site", "https://my-site.a.workers.dev", &v1, &raw1).unwrap();

        let (loaded, validated) = load_rollback_target(&dir, ACCT, "my-site", &rec1.deployment_id).unwrap();
        assert_eq!(loaded.artifact_digest, digest1);
        assert_eq!(validated.computed_digest, digest1);

        // Wrong account or script rejected
        assert!(load_rollback_target(&dir, acct_b, "my-site", &rec1.deployment_id).is_err());
        assert!(load_rollback_target(&dir, ACCT, "other-site", &rec1.deployment_id).is_err());

        // 5 deploys to Account B do NOT evict Account A's rollback snapshot for the same script name.
        for i in 0..5u8 {
            let html = format!("<h1>Account B Build {i}</h1>");
            let (r, d) = test_helpers::make_signed_artifact(
                COMMIT_A,
                html.as_bytes(),
                None,
                vec![("worker.mjs", "application/javascript+module", b"export default {};")],
            );
            let v = validate_artifact_json(&r, &d).unwrap();
            record_deployment(&dir, acct_b, "my-site", "https://my-site.b.workers.dev", &v, &r).unwrap();
        }
        assert_eq!(load_deployment_history(&dir, acct_b, "my-site").unwrap().len(), MAX_HISTORY_RECORDS);
        let (still_a, _) = load_rollback_target(&dir, ACCT, "my-site", &rec1.deployment_id).unwrap();
        assert_eq!(still_a.artifact_digest, digest1);

        // 6th deploy to Account A caps Account A at MAX_HISTORY_RECORDS.
        for i in 0..6u8 {
            let html = format!("<h1>Build {i}</h1>");
            let (r, d) = test_helpers::make_signed_artifact(
                COMMIT_A,
                html.as_bytes(),
                None,
                vec![("worker.mjs", "application/javascript+module", b"export default {};")],
            );
            let v = validate_artifact_json(&r, &d).unwrap();
            record_deployment(&dir, ACCT, "my-site", "https://my-site.a.workers.dev", &v, &r).unwrap();
        }
        let all_a = load_deployment_history(&dir, ACCT, "my-site").unwrap();
        assert_eq!(all_a.len(), MAX_HISTORY_RECORDS);
        assert_ne!(all_a[0].artifact_digest, digest1);

        // Corrupt history JSON fails closed without overwriting the corrupt file.
        let corrupt_path = history_path(&dir, ACCT, "corrupt-site").unwrap();
        fs::create_dir_all(corrupt_path.parent().unwrap()).unwrap();
        fs::write(&corrupt_path, b"{not-json").unwrap();
        assert!(record_deployment(&dir, ACCT, "corrupt-site", "https://corrupt.a.workers.dev", &v1, &raw1).is_err());
        assert_eq!(fs::read(&corrupt_path).unwrap(), b"{not-json");

        // Symlink app_data_dir fails closed before write_atomic.
        #[cfg(unix)]
        {
            let sym_dir = std::env::temp_dir().join(format!(
                "webseidon-art-sym-{}",
                SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
            ));
            std::os::unix::fs::symlink(&dir, &sym_dir).unwrap();
            assert!(record_deployment(&sym_dir, ACCT, "sym-site", "https://sym.a.workers.dev", &v1, &raw1).is_err());
            let _ = fs::remove_file(&sym_dir);
        }

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn utc_rfc3339_formats_epoch_and_known_date() {
        assert_eq!(format_utc_rfc3339(0), "1970-01-01T00:00:00Z");
        assert_eq!(format_utc_rfc3339(1_767_225_600), "2026-01-01T00:00:00Z");
    }
}
