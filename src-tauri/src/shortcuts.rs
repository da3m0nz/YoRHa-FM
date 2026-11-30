//! System-wide keyboard shortcuts. The plugin is set up here; which keys do
//! what is chosen in Settings and registered from the interface (see
//! src/useGlobalShortcuts.ts), so they can be changed without a restart.

use tauri::{AppHandle, Runtime};

pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_global_shortcut::Builder::new().build()
}

/// Bring the main window to the front (the "Show window" shortcut).
#[tauri::command]
pub fn show_main_window<R: Runtime>(app: AppHandle<R>) {
    crate::tray::show_main(&app);
}
