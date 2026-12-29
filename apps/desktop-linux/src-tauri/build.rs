fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&[
                "auth_session_status",
                "gh_check_permissions",
                "cf_deploy_site",
                "gh_create_and_seed_repo",
            ])),
    )
    .expect("Webseidon Linux desktop build script failed");
}
