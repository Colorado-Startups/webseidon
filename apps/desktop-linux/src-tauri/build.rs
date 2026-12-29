fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&[
                "secret_get",
                "secret_set",
                "secret_delete",
                "approve_ready",
                "approve_answer",
                "cf_connect",
                "cf_disconnect",
                "cf_accounts",
                "cf_deploy_site",
                "gh_device_start",
                "gh_device_poll",
                "gh_orgs",
                "gh_create_and_seed_repo",
                "audit_fetch_https",
                "harbor_state_load",
                "harbor_state_save",
                "harbor_profile_load",
                "harbor_profile_save",
                "harbor_profiles_list",
                "save_download",
            ])),
    )
    .expect("Webseidon Linux desktop build script failed");
}
