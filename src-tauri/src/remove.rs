//! "Remove YoRHa FM" in Settings, as in every YoRHa Software app. On Windows it opens the
//! uninstaller (which asks what to remove). macOS has no uninstaller, so the app removes
//! itself from /Applications/YoRHa Software after macOS asks for the password, and deletes
//! the person's settings and data only if they chose to. On Linux the package manager
//! removes it (the interface shows the command).

use tauri::AppHandle;
#[allow(unused_imports)]
use tauri::Manager;

#[tauri::command]
pub async fn remove_app(app: AppHandle, delete_data: bool) -> Result<(), String> {
    let _ = delete_data;
    #[cfg(windows)]
    {
        use tauri_plugin_opener::OpenerExt;
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let uninstaller = exe.parent().ok_or("no folder")?.join("uninstall.exe");
        if !uninstaller.exists() {
            return Err("uninstall.exe was not found".into());
        }
        app.opener().open_path(uninstaller.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())?;
        std::thread::sleep(std::time::Duration::from_millis(800));
        app.exit(0);
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let bundle = exe
            .ancestors()
            .find(|p| p.extension().is_some_and(|e| e == "app"))
            .ok_or("not in an app bundle")?
            .to_path_buf();
        let quote = |p: &std::path::Path| {
            p.to_string_lossy().replace('\\', "\\\\").replace('"', "\\\"").replace('\'', "'\\\\''")
        };
        let id = app.config().identifier.clone();
        let script = format!(
            "do shell script \"rm -rf '{}'; rmdir '/Applications/YoRHa Software' 2>/dev/null; pkgutil --forget {}.pkg 2>/dev/null; true\" with administrator privileges",
            quote(&bundle),
            id
        );
        let done = std::process::Command::new("/usr/bin/osascript").arg("-e").arg(&script).status().map_err(|e| e.to_string())?;
        if !done.success() {
            return Err("cancelled".into()); // the password was not given
        }
        {
            use tauri_plugin_autostart::ManagerExt;
            let _ = app.autolaunch().disable();
        }
        if delete_data {
            let paths = app.path();
            for dir in [paths.app_data_dir(), paths.app_config_dir(), paths.app_cache_dir(), paths.app_local_data_dir()].into_iter().flatten() {
                let _ = std::fs::remove_dir_all(dir);
            }
            if let Ok(home) = paths.home_dir() {
                let _ = std::fs::remove_dir_all(home.join("Library/WebKit").join(&id));
            }
        }
        app.exit(0);
        return Ok(());
    }
    #[allow(unreachable_code)]
    {
        let _ = app;
        Err("not on this system".into())
    }
}
