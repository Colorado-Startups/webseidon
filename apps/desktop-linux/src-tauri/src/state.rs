//! Isolated, atomic, per-site Harbor profile storage with legacy v2 migration.
//! Prevents cross-site state leakage, symlink attacks, path traversal, and partial writes.

use std::{
    fs::{self, OpenOptions},
    io::{self, Read, Write},
    path::{Component, Path, PathBuf},
};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

#[cfg(unix)]
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};

pub const MAX_PROFILE_BYTES: usize = 128 * 1024;
pub const MAX_INDEX_BYTES: usize = 128 * 1024;
pub const INDEX_SCHEMA_VERSION: u32 = 3;
pub const PROFILES_DIR: &str = "profiles";
pub const INDEX_FILE: &str = "profiles-index.json";
pub const LEGACY_STATE_FILE: &str = "harbor-state.json";
pub const LEGACY_MIGRATED_BAK: &str = "harbor-state.migrated.v2.bak";
pub const LEGACY_CORRUPT_BAK: &str = "harbor-state.corrupt.bak";
pub const LEGACY_FALLBACK_SITE_ID: &str = "legacy-site";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProfilesIndex {
    pub schema_version: u32,
    pub active_site: Option<String>,
    pub sites: Vec<String>,
    pub legacy_migrated: bool,
}

impl Default for ProfilesIndex {
    fn default() -> Self {
        Self {
            schema_version: INDEX_SCHEMA_VERSION,
            active_site: None,
            sites: Vec::new(),
            legacy_migrated: false,
        }
    }
}

/// Validates a canonical site slug: lowercase ASCII alphanumeric with inner hyphens,
/// 1 to 63 bytes, rejecting path separators, traversal sequences, and leading/trailing hyphens.
pub fn validate_site_id(id: &str) -> Result<String, String> {
    if id.is_empty() || id.len() > 63 {
        return Err(String::from("Site ID must be 1 to 63 characters"));
    }
    if id.contains('/') || id.contains('\\') || id.contains("..") {
        return Err(String::from("Site ID contains forbidden path characters"));
    }
    if id.starts_with('-') || id.ends_with('-') {
        return Err(String::from("Site ID cannot start or end with a hyphen"));
    }
    if !id
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    {
        return Err(String::from(
            "Site ID must contain only lowercase letters, digits, or hyphens",
        ));
    }
    Ok(id.to_owned())
}

/// Derives a safe canonical site slug from user-supplied text.
/// Returns `None` for empty strings or strings containing path separators / traversal sequences.
pub fn sanitize_site_id(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains("..")
    {
        return None;
    }
    let mapped: String = trimmed
        .to_ascii_lowercase()
        .chars()
        .take(63)
        .map(|c| {
            if c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' {
                c
            } else {
                '-'
            }
        })
        .collect();
    let clean = mapped.trim_matches('-');
    validate_site_id(clean).ok()
}

fn reject_symlink(path: &Path) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.file_type().is_symlink() => {
            Err(format!("Refusing symlink path: {}", path.display()))
        }
        Ok(_) => Ok(()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Failed to inspect path {}: {e}", path.display())),
    }
}

fn reject_parent_dir_components(path: &Path) -> Result<(), String> {
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(format!("Refusing path traversal: {}", path.display()));
        }
    }
    Ok(())
}

fn random_hex_16() -> Result<String, String> {
    use std::collections::hash_map::RandomState;
    use std::hash::{BuildHasher as _, Hasher as _};
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let mut hasher = RandomState::new().build_hasher();
    hasher.write_u128(nanos);
    hasher.write_u32(std::process::id());
    Ok(format!("{:016x}", hasher.finish()))
}

fn create_private_dir_all(dir: &Path) -> Result<(), String> {
    if dir.exists() {
        let meta = fs::symlink_metadata(dir).map_err(|e| format!("Inspect dir failed: {e}"))?;
        if meta.file_type().is_symlink() {
            return Err(format!("Refusing symlink directory: {}", dir.display()));
        }
        if !meta.is_dir() {
            return Err(format!("Path is not a directory: {}", dir.display()));
        }
        return Ok(());
    }
    fs::create_dir_all(dir).map_err(|e| format!("Create dir failed: {e}"))?;
    #[cfg(unix)]
    {
        let perms = fs::Permissions::from_mode(0o700);
        fs::set_permissions(dir, perms).map_err(|e| format!("Set dir permissions failed: {e}"))?;
    }
    Ok(())
}

/// Atomically writes `bytes` to `path` via a random same-directory temp file, fsync, and rename.
/// Rejects symlinks on target and parent and refuses `..` traversal components.
/// On any failure, removes the temp file best-effort without modifying any existing file at `path`.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    reject_parent_dir_components(path)?;
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .ok_or_else(|| String::from("Target path missing parent directory"))?;
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|n| !n.is_empty() && *n != "." && *n != "..")
        .ok_or_else(|| String::from("Target path missing valid filename"))?;

    reject_symlink(parent)?;
    reject_symlink(path)?;
    create_private_dir_all(parent)?;
    reject_symlink(parent)?;
    reject_symlink(path)?;

    let mut opts = OpenOptions::new();
    opts.write(true).create_new(true);
    #[cfg(unix)]
    opts.mode(0o600);

    let (tmp_path, mut file) = {
        let mut created = None;
        let mut last_err = None;
        for _ in 0..8 {
            let hex = random_hex_16()?;
            let candidate = parent.join(format!("{file_name}.tmp.{hex}"));
            match opts.open(&candidate) {
                Ok(f) => {
                    created = Some((candidate, f));
                    break;
                }
                Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {
                    last_err = Some(e);
                    continue;
                }
                Err(e) => return Err(format!("Failed to create temp file: {e}")),
            }
        }
        created.ok_or_else(|| {
            format!(
                "Failed to allocate unique temp file: {}",
                last_err
                    .map(|e| e.to_string())
                    .unwrap_or_else(|| String::from("name collision"))
            )
        })?
    };

    let write_res = (|| -> Result<(), String> {
        file.write_all(bytes)
            .map_err(|e| format!("Failed to write temp file: {e}"))?;
        file.sync_all()
            .map_err(|e| format!("Failed to sync temp file: {e}"))?;
        Ok(())
    })();
    drop(file);

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    if let Err(e) = fs::rename(&tmp_path, path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Failed to replace target file atomically: {e}"));
    }

    #[cfg(unix)]
    if let Ok(dir) = fs::File::open(parent) {
        let _ = dir.sync_all();
    }
    Ok(())
}

fn read_capped_json_object(
    path: &Path,
    max_bytes: usize,
) -> Result<Option<(String, Map<String, Value>)>, String> {
    reject_parent_dir_components(path)?;
    reject_symlink(path)?;
    let file = match OpenOptions::new().read(true).open(path) {
        Ok(f) => f,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("Failed to open {}: {e}", path.display())),
    };
    let meta = file
        .metadata()
        .map_err(|e| format!("Failed to stat {}: {e}", path.display()))?;
    if !meta.is_file() {
        return Err(format!("Refusing non-regular file: {}", path.display()));
    }
    if meta.len() > max_bytes as u64 {
        return Err(format!("Stored file exceeds {} byte limit", max_bytes));
    }

    let mut buf = Vec::new();
    file.take((max_bytes as u64) + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read {}: {e}", path.display()))?;
    if buf.len() > max_bytes {
        return Err(format!("Stored file exceeds {} byte limit", max_bytes));
    }

    let text = String::from_utf8(buf)
        .map_err(|_| format!("Stored file is not valid UTF-8: {}", path.display()))?;
    let value: Value = serde_json::from_str(&text)
        .map_err(|_| format!("Stored file is not valid JSON: {}", path.display()))?;
    match value {
        Value::Object(map) => Ok(Some((text, map))),
        _ => Err(format!("Stored file must be a JSON object: {}", path.display())),
    }
}

fn parse_json_object(raw: &str, label: &str) -> Result<Map<String, Value>, String> {
    let value: Value =
        serde_json::from_str(raw).map_err(|_| format!("Invalid {label} JSON"))?;
    match value {
        Value::Object(map) => Ok(map),
        _ => Err(format!("{label} JSON must be an object")),
    }
}

fn collect_unique_strings(target: &mut Vec<String>, val: Option<&Value>) {
    let Some(items) = val.and_then(Value::as_array) else {
        return;
    };
    for item in items {
        if let Some(s) = item.as_str()
            && !target.iter().any(|existing| existing == s)
        {
            target.push(s.to_owned());
        }
    }
}

pub struct ProfileStore {
    root: PathBuf,
}

impl ProfileStore {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    pub fn profiles_dir(&self) -> PathBuf {
        self.root.join(PROFILES_DIR)
    }

    pub fn index_path(&self) -> PathBuf {
        self.root.join(INDEX_FILE)
    }

    pub fn legacy_path(&self) -> PathBuf {
        self.root.join(LEGACY_STATE_FILE)
    }

    pub fn profile_path(&self, site_id: &str) -> Result<PathBuf, String> {
        let clean = validate_site_id(site_id)?;
        let path = self.profiles_dir().join(format!("{clean}.json"));
        reject_parent_dir_components(&path)?;
        if !path.starts_with(&self.root) {
            return Err(String::from("Profile path escapes store root"));
        }
        Ok(path)
    }

    fn read_index_raw(&self) -> Result<ProfilesIndex, String> {
        reject_symlink(&self.root)?;
        let index_path = self.index_path();
        match read_capped_json_object(&index_path, MAX_INDEX_BYTES)? {
            None => Ok(ProfilesIndex::default()),
            Some((raw, _)) => serde_json::from_str::<ProfilesIndex>(&raw)
                .map_err(|e| format!("Invalid profiles index: {e}")),
        }
    }

    fn write_index(&self, index: &ProfilesIndex) -> Result<(), String> {
        let bytes = serde_json::to_vec_pretty(index)
            .map_err(|e| format!("Failed to serialize profiles index: {e}"))?;
        if bytes.len() > MAX_INDEX_BYTES {
            return Err(String::from("Profiles index exceeds 128 KB limit"));
        }
        write_atomic(&self.index_path(), &bytes)
    }

    fn quarantine_corrupt_legacy(&self, legacy_path: &Path) -> Result<(), String> {
        let corrupt_bak = self.root.join(LEGACY_CORRUPT_BAK);
        reject_symlink(&corrupt_bak)?;
        fs::rename(legacy_path, &corrupt_bak)
            .map_err(|e| format!("Failed to quarantine corrupt legacy state: {e}"))?;
        let index = ProfilesIndex {
            schema_version: INDEX_SCHEMA_VERSION,
            active_site: None,
            sites: Vec::new(),
            legacy_migrated: true,
        };
        self.write_index(&index)
    }

    /// Migrates legacy `<root>/harbor-state.json` once if `profiles-index.json` does not exist.
    /// Quarantines unverified `completedNodes` into `legacyClaimedNodes` and never fabricates evidence.
    /// Corrupt, unreadable, oversized, or non-object legacy files are quarantined cleanly.
    pub fn migrate_legacy_if_needed(&self) -> Result<(), String> {
        reject_symlink(&self.root)?;
        let index_path = self.index_path();
        reject_symlink(&index_path)?;
        if index_path.exists() {
            return Ok(());
        }

        let legacy_path = self.legacy_path();
        match fs::symlink_metadata(&legacy_path) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(()),
            Ok(meta) if meta.file_type().is_symlink() => {
                return Err(format!(
                    "Refusing symlink legacy state file: {}",
                    legacy_path.display()
                ));
            }
            Err(e) => return Err(format!("Failed to inspect legacy state: {e}")),
            Ok(_) => {}
        }

        let parsed = match read_capped_json_object(&legacy_path, MAX_PROFILE_BYTES) {
            Ok(Some(res)) => res,
            Ok(None) => return Ok(()),
            Err(_) => return self.quarantine_corrupt_legacy(&legacy_path),
        };

        let (_, mut obj) = parsed;
        let site_id = obj
            .get("siteName")
            .and_then(Value::as_str)
            .and_then(sanitize_site_id)
            .unwrap_or_else(|| String::from(LEGACY_FALLBACK_SITE_ID));

        let mut claimed = Vec::new();
        collect_unique_strings(&mut claimed, obj.get("legacyClaimedNodes"));
        collect_unique_strings(&mut claimed, obj.get("completedNodes"));

        obj.insert(String::from("siteName"), Value::String(site_id.clone()));
        obj.insert(
            String::from("legacyClaimedNodes"),
            Value::Array(claimed.into_iter().map(Value::String).collect()),
        );
        obj.insert(String::from("completedNodes"), Value::Array(Vec::new()));
        obj.insert(String::from("nodeEvidence"), Value::Object(Map::new()));
        obj.insert(String::from("voyagePct"), Value::from(0));

        let migrated_bytes = match serde_json::to_vec_pretty(&Value::Object(obj)) {
            Ok(b) if b.len() <= MAX_PROFILE_BYTES => b,
            _ => return self.quarantine_corrupt_legacy(&legacy_path),
        };

        let profile_path = self.profile_path(&site_id)?;
        write_atomic(&profile_path, &migrated_bytes)?;

        let index = ProfilesIndex {
            schema_version: INDEX_SCHEMA_VERSION,
            active_site: Some(site_id.clone()),
            sites: vec![site_id],
            legacy_migrated: true,
        };
        self.write_index(&index)?;

        let migrated_bak = self.root.join(LEGACY_MIGRATED_BAK);
        reject_symlink(&migrated_bak)?;
        fs::rename(&legacy_path, &migrated_bak)
            .map_err(|e| format!("Failed to archive migrated legacy state: {e}"))?;
        Ok(())
    }

    pub fn list_profiles(&self) -> Result<ProfilesIndex, String> {
        self.migrate_legacy_if_needed()?;
        self.read_index_raw()
    }

    pub fn load_profile(&self, site_id: &str) -> Result<Option<String>, String> {
        let clean = validate_site_id(site_id)?;
        self.migrate_legacy_if_needed()?;
        reject_symlink(&self.root)?;
        reject_symlink(&self.profiles_dir())?;
        let path = self.profile_path(&clean)?;
        match read_capped_json_object(&path, MAX_PROFILE_BYTES)? {
            Some((raw, _)) => Ok(Some(raw)),
            None => Ok(None),
        }
    }

    pub fn save_profile(&self, site_id: &str, state_json: &str) -> Result<(), String> {
        let clean = validate_site_id(site_id)?;
        if state_json.len() > MAX_PROFILE_BYTES {
            return Err(String::from("Harbor profile exceeds 128 KB limit"));
        }
        let obj = parse_json_object(state_json, "Harbor profile")?;

        if let Some(val) = obj.get("siteName") {
            let Some(raw_name) = val.as_str() else {
                return Err(String::from("Harbor profile siteName must be a string"));
            };
            let derived = sanitize_site_id(raw_name);
            if derived.as_deref() != Some(clean.as_str()) {
                return Err(format!(
                    "Refusing to save profile '{clean}': payload siteName '{raw_name}' does not match target site"
                ));
            }
        }

        self.migrate_legacy_if_needed()?;
        reject_symlink(&self.root)?;
        reject_symlink(&self.profiles_dir())?;
        reject_symlink(&self.index_path())?;

        let mut index = self.read_index_raw()?;
        if !index.sites.iter().any(|s| s == &clean) {
            index.sites.push(clean.clone());
        }
        index.schema_version = INDEX_SCHEMA_VERSION;
        index.active_site = Some(clean.clone());

        let index_bytes = serde_json::to_vec_pretty(&index)
            .map_err(|e| format!("Failed to serialize profiles index: {e}"))?;
        if index_bytes.len() > MAX_INDEX_BYTES {
            return Err(String::from("Profiles index exceeds 128 KB limit"));
        }

        let profile_path = self.profile_path(&clean)?;
        write_atomic(&profile_path, state_json.as_bytes())?;
        write_atomic(&self.index_path(), &index_bytes)?;
        Ok(())
    }

    pub fn load_active(&self) -> Result<Option<String>, String> {
        let index = self.list_profiles()?;
        let Some(active) = index.active_site else {
            return Ok(None);
        };
        self.load_profile(&active)
    }

    pub fn save_active(&self, state_json: &str) -> Result<(), String> {
        if state_json.len() > MAX_PROFILE_BYTES {
            return Err(String::from("Harbor profile exceeds 128 KB limit"));
        }
        let obj = parse_json_object(state_json, "Harbor profile")?;
        self.migrate_legacy_if_needed()?;

        let site_id = if let Some(val) = obj.get("siteName") {
            let Some(raw_name) = val.as_str() else {
                return Err(String::from("Harbor profile siteName must be a string"));
            };
            sanitize_site_id(raw_name)
                .ok_or_else(|| format!("Invalid siteName for Harbor profile: '{raw_name}'"))?
        } else {
            let index = self.read_index_raw()?;
            let active = index.active_site.ok_or_else(|| {
                String::from("Harbor profile missing siteName and no active site is selected")
            })?;
            validate_site_id(&active)?
        };

        self.save_profile(&site_id, state_json)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TestDir(PathBuf);

    impl TestDir {
        fn new(label: &str) -> Self {
            let hex = random_hex_16().expect("random hex");
            let path = std::env::temp_dir().join(format!("webseidon-state-{label}-{hex}"));
            create_private_dir_all(&path).expect("create test dir");
            Self(path)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            #[cfg(unix)]
            {
                let _ = fs::set_permissions(&self.0, fs::Permissions::from_mode(0o700));
                let profiles = self.0.join(PROFILES_DIR);
                if profiles.exists() {
                    let _ = fs::set_permissions(&profiles, fs::Permissions::from_mode(0o700));
                }
            }
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn count_tmp_files(dir: &Path) -> usize {
        let Ok(entries) = fs::read_dir(dir) else {
            return 0;
        };
        entries
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp."))
            .count()
    }

    #[test]
    fn validate_site_id_accepts_slugs_and_rejects_traversal() {
        let max_len = "a".repeat(63);
        for ok in ["a", "my-site", "site-123", max_len.as_str(), "a-b-c"] {
            assert_eq!(validate_site_id(ok).unwrap(), ok);
        }

        let too_long = "a".repeat(64);
        for bad in [
            "",
            too_long.as_str(),
            "My-Site",
            "-lead",
            "trail-",
            "../evil",
            "a/b",
            "a\\b",
            "a..b",
            "a_b",
            "a b",
            "site.json",
        ] {
            assert!(validate_site_id(bad).is_err(), "{bad:?} should be rejected");
        }

        assert_eq!(sanitize_site_id("Legacy Demo"), Some(String::from("legacy-demo")));
        assert_eq!(sanitize_site_id("../bad"), None);
        assert_eq!(sanitize_site_id("a\\b"), None);
        assert_eq!(sanitize_site_id("   "), None);
    }

    #[test]
    fn write_atomic_failure_injection_preserves_existing_file_and_leaves_no_tmp() {
        let dir = TestDir::new("fail");
        let store = ProfileStore::new(dir.path().to_path_buf());
        let site_a = r#"{"siteName":"site-a","workersUrl":"https://a.workers.dev","voyagePct":20,"completedNodes":["node-cloudflare"]}"#;
        store.save_profile("site-a", site_a).unwrap();

        let profile_path = store.profile_path("site-a").unwrap();
        let before = fs::read(&profile_path).unwrap();

        // Oversized payload > 128 KB
        let huge = format!(r#"{{"siteName":"site-a","pad":"{}"}}"#, "x".repeat(MAX_PROFILE_BYTES));
        assert!(store.save_profile("site-a", &huge).is_err());
        assert_eq!(fs::read(&profile_path).unwrap(), before);
        assert_eq!(count_tmp_files(&store.profiles_dir()), 0);

        // Invalid JSON and non-object JSON
        assert!(store.save_profile("site-a", "{not-json").is_err());
        assert!(store.save_profile("site-a", "[]").is_err());
        assert_eq!(fs::read(&profile_path).unwrap(), before);
        assert_eq!(count_tmp_files(&store.profiles_dir()), 0);

        // Wrong-site guard mismatch
        let wrong_site = r#"{"siteName":"site-b","workersUrl":"https://b.workers.dev"}"#;
        assert!(store.save_profile("site-a", wrong_site).is_err());
        assert_eq!(fs::read(&profile_path).unwrap(), before);
        assert_eq!(count_tmp_files(&store.profiles_dir()), 0);

        // Traversal inside siteName even if sanitized slug matches
        let sneaky = r#"{"siteName":"../site-a"}"#;
        assert!(store.save_profile("site-a", sneaky).is_err());
        assert_eq!(fs::read(&profile_path).unwrap(), before);

        // Rename failure: target path is a directory
        let dir_target = dir.path().join("is-a-dir");
        fs::create_dir(&dir_target).unwrap();
        assert!(write_atomic(&dir_target, b"hello").is_err());
        assert_eq!(count_tmp_files(dir.path()), 0);
        assert_eq!(fs::read(&profile_path).unwrap(), before);

        // Read-only profiles dir failure injection (effective on non-root Unix runners)
        #[cfg(unix)]
        {
            let profiles_dir = store.profiles_dir();
            fs::set_permissions(&profiles_dir, fs::Permissions::from_mode(0o555)).unwrap();
            let res = store.save_profile(
                "site-a",
                r#"{"siteName":"site-a","workersUrl":"https://new.workers.dev"}"#,
            );
            fs::set_permissions(&profiles_dir, fs::Permissions::from_mode(0o700)).unwrap();
            if res.is_err() {
                assert_eq!(fs::read(&profile_path).unwrap(), before);
                assert_eq!(count_tmp_files(&profiles_dir), 0);
            }
        }
    }

    #[cfg(unix)]
    #[test]
    fn write_atomic_and_store_reject_symlinks_and_set_private_modes() {
        let dir = TestDir::new("symlink");
        let outside = TestDir::new("outside");
        let victim = outside.path().join("victim.json");
        fs::write(&victim, b"do-not-touch").unwrap();

        let link_target = dir.path().join("link.json");
        std::os::unix::fs::symlink(&victim, &link_target).unwrap();
        assert!(write_atomic(&link_target, b"overwrite").is_err());
        assert_eq!(fs::read(&victim).unwrap(), b"do-not-touch");
        assert_eq!(count_tmp_files(dir.path()), 0);

        let store_dir = TestDir::new("store-sym");
        let store = ProfileStore::new(store_dir.path().to_path_buf());
        store
            .save_profile("alpha", r#"{"siteName":"alpha","voyagePct":0}"#)
            .unwrap();
        let profiles_mode = fs::metadata(store.profiles_dir()).unwrap().permissions().mode() & 0o777;
        let file_mode = fs::metadata(store.profile_path("alpha").unwrap())
            .unwrap()
            .permissions()
            .mode()
            & 0o777;
        assert_eq!(profiles_mode, 0o700);
        assert_eq!(file_mode, 0o600);
        assert_eq!(count_tmp_files(&store.profiles_dir()), 0);

        // Symlink profile file rejected on load and save
        let beta_link = store.profile_path("beta").unwrap();
        std::os::unix::fs::symlink(&victim, &beta_link).unwrap();
        assert!(store.load_profile("beta").is_err());
        assert!(store.save_profile("beta", r#"{"siteName":"beta"}"#).is_err());
        assert_eq!(fs::read(&victim).unwrap(), b"do-not-touch");
    }

    #[test]
    fn three_site_isolation_and_restart_survival() {
        let dir = TestDir::new("three-sites");
        {
            let store = ProfileStore::new(dir.path().to_path_buf());
            store
                .save_profile(
                    "site-a",
                    r#"{"siteName":"site-a","workersUrl":"https://a.workers.dev","telemetry":{"hasCspHeaders":true},"completedNodes":["node-cloudflare"],"nodeEvidence":{"node-cloudflare":{"source":"cloudflare-oauth","verifiedAtIso":"2026-12-28T00:00:00Z"}},"voyagePct":20}"#,
                )
                .unwrap();
            store
                .save_profile(
                    "site-b",
                    r#"{"siteName":"site-b","workersUrl":"https://b.workers.dev","telemetry":{"hasLlmsTxt":true},"completedNodes":["node-github"],"nodeEvidence":{"node-github":{"source":"github-oauth","verifiedAtIso":"2026-12-28T01:00:00Z"}},"voyagePct":20}"#,
                )
                .unwrap();
            store
                .save_profile(
                    "site-c",
                    r#"{"siteName":"site-c","workersUrl":"https://c.workers.dev","telemetry":{},"completedNodes":[],"nodeEvidence":{},"voyagePct":0}"#,
                )
                .unwrap();
        }

        // Simulated restart with fresh ProfileStore handle
        let restarted = ProfileStore::new(dir.path().to_path_buf());
        let index = restarted.list_profiles().unwrap();
        assert_eq!(index.schema_version, 3);
        assert_eq!(index.active_site.as_deref(), Some("site-c"));
        assert_eq!(index.sites, vec!["site-a", "site-b", "site-c"]);
        assert!(!index.legacy_migrated);

        let a: Value = serde_json::from_str(&restarted.load_profile("site-a").unwrap().unwrap()).unwrap();
        let b: Value = serde_json::from_str(&restarted.load_profile("site-b").unwrap().unwrap()).unwrap();
        let c: Value = serde_json::from_str(&restarted.load_profile("site-c").unwrap().unwrap()).unwrap();

        assert_eq!(a["workersUrl"], "https://a.workers.dev");
        assert_eq!(a["completedNodes"][0], "node-cloudflare");
        assert_eq!(a["telemetry"]["hasCspHeaders"], true);
        assert!(a["telemetry"].get("hasLlmsTxt").is_none());

        assert_eq!(b["workersUrl"], "https://b.workers.dev");
        assert_eq!(b["completedNodes"][0], "node-github");
        assert_eq!(b["telemetry"]["hasLlmsTxt"], true);
        assert!(b["telemetry"].get("hasCspHeaders").is_none());

        assert_eq!(c["workersUrl"], "https://c.workers.dev");
        assert_eq!(c["completedNodes"].as_array().unwrap().len(), 0);
        assert_eq!(c["nodeEvidence"].as_object().unwrap().len(), 0);
        assert_eq!(c["voyagePct"], 0);

        // Missing profile returns Ok(None)
        assert_eq!(restarted.load_profile("never-created").unwrap(), None);
        assert_eq!(count_tmp_files(&restarted.profiles_dir()), 0);
    }

    #[test]
    fn legacy_false_100_migration_quarantines_claims_and_is_idempotent() {
        let dir = TestDir::new("legacy-mig");
        let legacy = r#"{
            "siteName": "Legacy Demo",
            "workersUrl": "https://legacy.workers.dev",
            "voyagePct": 100,
            "completedNodes": ["node-ai", "node-github", "node-cloudflare", "node-live", "node-adventures"]
        }"#;
        fs::write(dir.path().join(LEGACY_STATE_FILE), legacy).unwrap();

        let store = ProfileStore::new(dir.path().to_path_buf());
        let active_raw = store.load_active().unwrap().expect("migrated active profile");
        let active: Value = serde_json::from_str(&active_raw).unwrap();

        assert_eq!(active["siteName"], "legacy-demo");
        assert_eq!(active["workersUrl"], "https://legacy.workers.dev");
        assert_eq!(active["voyagePct"], 0);
        assert_eq!(active["completedNodes"].as_array().unwrap().len(), 0);
        assert_eq!(active["nodeEvidence"].as_object().unwrap().len(), 0);
        assert_eq!(active["legacyClaimedNodes"].as_array().unwrap().len(), 5);

        assert!(!dir.path().join(LEGACY_STATE_FILE).exists());
        assert!(dir.path().join(LEGACY_MIGRATED_BAK).exists());

        let index = store.list_profiles().unwrap();
        assert_eq!(index.schema_version, 3);
        assert_eq!(index.active_site.as_deref(), Some("legacy-demo"));
        assert_eq!(index.sites, vec!["legacy-demo"]);
        assert!(index.legacy_migrated);

        // Update profile and verify a second migration pass is a pure no-op
        let updated = r#"{"siteName":"legacy-demo","workersUrl":"https://updated.workers.dev","completedNodes":[],"nodeEvidence":{},"voyagePct":0}"#;
        store.save_profile("legacy-demo", updated).unwrap();
        store.migrate_legacy_if_needed().unwrap();
        let after: Value = serde_json::from_str(&store.load_active().unwrap().unwrap()).unwrap();
        assert_eq!(after["workersUrl"], "https://updated.workers.dev");
    }

    #[test]
    fn legacy_invalid_sitename_falls_back_and_corrupt_files_quarantine() {
        let dir_bad_name = TestDir::new("legacy-badname");
        fs::write(
            dir_bad_name.path().join(LEGACY_STATE_FILE),
            r#"{"siteName":"../evil","completedNodes":["node-ai"],"voyagePct":100}"#,
        )
        .unwrap();
        let store1 = ProfileStore::new(dir_bad_name.path().to_path_buf());
        let raw = store1.load_active().unwrap().unwrap();
        let v: Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(v["siteName"], LEGACY_FALLBACK_SITE_ID);
        assert_eq!(v["completedNodes"].as_array().unwrap().len(), 0);
        assert_eq!(v["legacyClaimedNodes"][0], "node-ai");

        let dir_corrupt = TestDir::new("legacy-corrupt");
        fs::write(dir_corrupt.path().join(LEGACY_STATE_FILE), "{broken-json").unwrap();
        let store2 = ProfileStore::new(dir_corrupt.path().to_path_buf());
        assert_eq!(store2.load_active().unwrap(), None);
        assert!(!dir_corrupt.path().join(LEGACY_STATE_FILE).exists());
        assert!(dir_corrupt.path().join(LEGACY_CORRUPT_BAK).exists());
        let idx = store2.list_profiles().unwrap();
        assert_eq!(idx.schema_version, 3);
        assert!(idx.legacy_migrated);
        assert!(idx.sites.is_empty());

        let dir_huge = TestDir::new("legacy-huge");
        let huge = format!(r#"{{"siteName":"x","pad":"{}"}}"#, "z".repeat(MAX_PROFILE_BYTES));
        fs::write(dir_huge.path().join(LEGACY_STATE_FILE), huge).unwrap();
        let store3 = ProfileStore::new(dir_huge.path().to_path_buf());
        assert_eq!(store3.load_active().unwrap(), None);
        assert!(dir_huge.path().join(LEGACY_CORRUPT_BAK).exists());
    }

    #[test]
    fn save_active_derives_site_id_and_rejects_missing_or_oversized() {
        let dir = TestDir::new("save-active");
        let store = ProfileStore::new(dir.path().to_path_buf());

        assert!(store.save_active(r#"{"voyagePct":0}"#).is_err());
        let huge = format!(r#"{{"siteName":"a","pad":"{}"}}"#, "q".repeat(MAX_PROFILE_BYTES));
        assert!(store.save_active(&huge).is_err());

        store
            .save_active(r#"{"siteName":"first-site","workersUrl":"https://first.workers.dev"}"#)
            .unwrap();
        assert_eq!(store.list_profiles().unwrap().active_site.as_deref(), Some("first-site"));
        let loaded: Value = serde_json::from_str(&store.load_active().unwrap().unwrap()).unwrap();
        assert_eq!(loaded["workersUrl"], "https://first.workers.dev");
    }
}
