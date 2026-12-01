//! Track-change popup: a small, borderless, always-on-top window in the
//! screen corner that shows the new track for a few seconds. It never takes
//! focus, so it doesn't interrupt typing in another app.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Runtime, WebviewWindowBuilder};

const LABEL: &str = "toast";
const WIDTH: f64 = 340.0;
const HEIGHT: f64 = 84.0;
const MARGIN: f64 = 14.0;
const SHOW_MS: u64 = 4500;

static GENERATION: AtomicU64 = AtomicU64::new(0);

pub fn create(app: &tauri::App) -> tauri::Result<()> {
    let builder = WebviewWindowBuilder::new(app, LABEL, crate::page_url("toast"))
        .title("YoRHa FM")
        .inner_size(WIDTH, HEIGHT)
        .resizable(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .visible(false);
    builder.build()?;
    Ok(())
}

/// Top-right on macOS (under the menu bar), bottom-right on Windows (above the taskbar).
fn place<R: Runtime>(app: &AppHandle<R>, win: &tauri::WebviewWindow<R>) {
    let monitor = app
        .get_webview_window("main")
        .and_then(|m| m.current_monitor().ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten());
    let Some(monitor) = monitor else { return };
    let scale = monitor.scale_factor();
    let area = monitor.work_area();
    let (w, h, m) = ((WIDTH * scale) as i32, (HEIGHT * scale) as i32, (MARGIN * scale) as i32);
    let x = area.position.x + area.size.width as i32 - w - m;
    #[cfg(target_os = "macos")]
    let y = area.position.y + m;
    #[cfg(not(target_os = "macos"))]
    let y = area.position.y + area.size.height as i32 - h - m;
    let _ = win.set_position(PhysicalPosition::new(x, y));
}

/// Show the popup with the given track info; it hides itself after a few seconds.
#[tauri::command]
pub fn show_toast<R: Runtime>(app: AppHandle<R>, payload: serde_json::Value) {
    let Some(win) = app.get_webview_window(LABEL) else { return };
    place(&app, &win);
    let _ = win.emit_to(LABEL, "toast-show", payload.clone());
    let _ = win.show();
    let show_ms = payload.get("duration").and_then(|d| d.as_u64()).unwrap_or(SHOW_MS).clamp(2000, 20000);
    let gen = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(show_ms)).await;
        if GENERATION.load(Ordering::SeqCst) != gen {
            return;
        }
        let _ = win.emit_to(LABEL, "toast-hide", ());
        tokio::time::sleep(Duration::from_millis(350)).await;
        if GENERATION.load(Ordering::SeqCst) == gen {
            let _ = win.hide();
        }
    });
}

/// Clicking the popup opens the main window (and, for an update, its Updates settings).
#[tauri::command]
pub fn toast_clicked<R: Runtime>(app: AppHandle<R>, kind: Option<String>) {
    GENERATION.fetch_add(1, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window(LABEL) {
        let _ = win.hide();
    }
    crate::tray::show_main(&app);
    if let Some(kind) = kind {
        let _ = app.emit_to("main", "toast-action", kind);
    }
}
