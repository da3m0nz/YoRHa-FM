//! System-wide keyboard shortcuts that work while the app is in the background.
//!
//! macOS: ⌘⌥P play/pause, ⌘⌥→ next, ⌘⌥← previous, ⌘⌥Y show window.
//! Windows: the same with Ctrl+Alt.

use tauri::{AppHandle, Runtime};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::tray::{send_command, show_main};

#[cfg(target_os = "macos")]
const MODS: Modifiers = Modifiers::SUPER.union(Modifiers::ALT);
#[cfg(not(target_os = "macos"))]
const MODS: Modifiers = Modifiers::CONTROL.union(Modifiers::ALT);

const BINDINGS: [(Code, &str); 4] = [
    (Code::KeyP, "toggle"),
    (Code::ArrowRight, "next"),
    (Code::ArrowLeft, "prev"),
    (Code::KeyY, "show"),
];

pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, shortcut, event| {
            if event.state() != ShortcutState::Pressed {
                return;
            }
            for (code, command) in BINDINGS {
                if shortcut == &Shortcut::new(Some(MODS), code) {
                    if command == "show" {
                        show_main(app);
                    } else {
                        send_command(app, command);
                    }
                }
            }
        })
        .build()
}

/// Register each shortcut on its own so one taken by another app doesn't block the rest.
pub fn register<R: Runtime>(app: &AppHandle<R>) {
    for (code, _) in BINDINGS {
        if let Err(e) = app.global_shortcut().register(Shortcut::new(Some(MODS), code)) {
            eprintln!("YoRHa FM: could not register shortcut {code:?}: {e}");
        }
    }
}
