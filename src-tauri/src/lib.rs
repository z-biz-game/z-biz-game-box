mod install;
mod server;

use tauri::Manager;

/// 本机游戏根目录：<AppData>/games/<repo>/{repo,site,install.json}
#[tauri::command]
fn games_root(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir 不可用: {e}"))?
        .join("games");
    std::fs::create_dir_all(&dir).map_err(|e| format!("建 games 目录失败: {e}"))?;
    Ok(dir.to_string_lossy().into_owned())
}

#[tauri::command]
fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            games_root,
            app_version,
            install::install_game,
            install::uninstall_game,
            install::list_installed,
            server::serve_dir,
            server::stop_server,
        ])
        .run(tauri::generate_context!())
        .expect("启动 z-biz-game-box 失败");
}
