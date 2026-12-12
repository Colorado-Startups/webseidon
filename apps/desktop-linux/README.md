# Webseidon Linux Desktop App (Apache-2.0)

Free open-source Tauri 2 desktop build for Ubuntu / Debian (`.deb`) and portable Linux (`x86_64.AppImage`), sharing the live 3D Harbor Studio frontend (`game/public/`).

| Artifact | Target | Architecture | Download / Build |
|---|---|---|---|
| **AppImage** | Any x86_64 Linux distro | `x86_64` | [GitHub Releases](https://github.com/Colorado-Startups/webseidon/releases) |
| **Debian Package** | Ubuntu 22.04+ / Debian 12+ | `amd64` (`.deb`) | `sudo apt install ./Webseidon_*.deb` |
| **Local Build** | Ubuntu 22.04 with WebKitGTK 4.1 | `cargo tauri build` | `cargo tauri build --bundles appimage,deb` |
