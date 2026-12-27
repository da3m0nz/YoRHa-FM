//! "Open at login" and "Start minimized".
//!
//! The login item (autostart plugin) launches the app with `--autostart`.
//! That launch stays in the menu bar / tray unless the user turned "Start
//! minimized" off. The choice is kept in a small file, because it has to be
//! known before the window (and its web view) exist.

use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub const AUTOSTART_ARG: &str = "--autostart";

/// Present when "Start minimized" is turned off (it's on by default).
fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("start-visible"))
}

pub fn start_minimized(app: &AppHandle) -> bool {
    !file(app).is_some_and(|f| f.exists())
}

/// Points "Open at login" at this copy of the app, in case it moved (for example into
/// the "YoRHa Software" folder, where the installers put it).
pub fn refresh_login_item(app: &AppHandle) {
    use tauri_plugin_autostart::ManagerExt;
    let login = app.autolaunch();
    if login.is_enabled().unwrap_or(false) {
        let _ = login.enable();
    }
}

/// Launched by the login item (rather than by the user)?
pub fn launched_at_login() -> bool {
    std::env::args().any(|a| a == AUTOSTART_ARG)
}

#[tauri::command]
pub fn get_start_minimized(app: AppHandle) -> bool {
    start_minimized(&app)
}

#[tauri::command]
pub fn set_start_minimized(app: AppHandle, enabled: bool) -> Result<(), String> {
    let f = file(&app).ok_or("no config directory")?;
    if !enabled {
        if let Some(dir) = f.parent() {
            std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        std::fs::write(&f, b"1").map_err(|e| e.to_string())
    } else {
        match std::fs::remove_file(&f) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
            _ => Ok(()),
        }
    }
}

/// When this copy of the app was installed (the program file's time, in seconds): it changes
/// with every update and reinstall, so the welcome screens can show again after one.
#[tauri::command]
pub fn install_stamp() -> Option<u64> {
    let exe = std::env::current_exe().ok()?;
    let meta = std::fs::metadata(exe).ok()?;
    let time = meta.modified().or_else(|_| meta.created()).ok()?;
    time.duration_since(std::time::UNIX_EPOCH).ok().map(|d| d.as_secs())
}
