fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&[
                "auth_session_status",
                "gh_check_permissions",
                "cf_deploy_site",
                "cf_rollback_site",
                "gh_create_and_seed_repo",
                "harbor_state_load",
                "harbor_state_save",
                "harbor_profile_load",
                "harbor_profile_save",
                "harbor_profiles_list",
            ])),
    )
    .expect("Webseidon Linux desktop build script failed");
}
