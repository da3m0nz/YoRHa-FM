//! Menu bar (macOS) / system tray (Windows) icon with playback controls.

use std::sync::Mutex;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Runtime,
};

pub const TRAY_ID: &str = "main";
pub const COMMAND_EVENT: &str = "yorha://command";

/// Menu items whose labels change at runtime (language, play/pause state).
pub struct TrayItems<R: Runtime> {
    show: MenuItem<R>,
    toggle: MenuItem<R>,
    next: MenuItem<R>,
    prev: MenuItem<R>,
    quit: MenuItem<R>,
}

pub struct TrayState<R: Runtime>(pub Mutex<Option<TrayItems<R>>>);

/// macOS: show the Dock icon only while the window is open. Closed, YoRHa FM
/// lives in the menu bar alone (like the tray on Windows); minimized, it stays in the Dock.
pub fn set_dock_visible<R: Runtime>(app: &AppHandle<R>, visible: bool) {
    #[cfg(target_os = "macos")]
    let _ = app.set_dock_visibility(visible);
    #[cfg(not(target_os = "macos"))]
    let _ = (app, visible);
}

/// Close the window to the menu bar / tray; the music keeps playing.
pub fn hide_main<R: Runtime>(app: &AppHandle<R>) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.hide();
    }
    set_dock_visible(app, false);
}

pub fn show_main<R: Runtime>(app: &AppHandle<R>) {
    set_dock_visible(app, true);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn toggle_main<R: Runtime>(app: &AppHandle<R>) {
    if let Some(w) = app.get_webview_window("main") {
        if w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false) {
            hide_main(app);
        } else {
            show_main(app);
        }
    }
}

pub fn send_command<R: Runtime>(app: &AppHandle<R>, command: &str) {
    let _ = app.emit(COMMAND_EVENT, command);
}

pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show YoRHa FM", true, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", "Play", true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", "Next Station", true, None::<&str>)?;
    let prev = MenuItem::with_id(app, "prev", "Previous Station", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit YoRHa FM", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &show,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &next,
            &prev,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    // macOS: monochrome template icon that adapts to the menu bar.
    // Windows: the colored app icon, edge to edge so it matches other tray icons,
    // and visible on light and dark taskbars.
    #[cfg(target_os = "macos")]
    let icon = Image::from_bytes(include_bytes!("../icons/tray-template.png"))?;
    #[cfg(not(target_os = "macos"))]
    let icon = Image::from_bytes(include_bytes!("../icons/tray-windows.png"))?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .icon_as_template(cfg!(target_os = "macos"))
        .tooltip("YoRHa FM")
        .menu(&menu)
        // macOS convention: clicking a menu bar item opens its menu.
        // Windows convention: left click opens the window, right click the menu.
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main(app),
            "toggle" | "next" | "prev" => send_command(app, event.id.as_ref()),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if !cfg!(target_os = "macos") {
                    toggle_main(tray.app_handle());
                }
            }
        })
        .build(app)?;

    app.manage(TrayState(Mutex::new(Some(TrayItems { show, toggle, next, prev, quit }))));
    Ok(())
}

#[derive(serde::Deserialize)]
pub struct TrayLabels {
    /// The app's name in the interface language (tray tooltip).
    #[serde(default)]
    app: String,
    show: String,
    play: String,
    pause: String,
    next: String,
    prev: String,
    quit: String,
}

fn truncate(s: &str, max: usize) -> String {
    if s.chars().count() <= max {
        s.to_string()
    } else {
        format!("{}…", s.chars().take(max - 1).collect::<String>())
    }
}

/// Called by the UI whenever the track, play state or language changes.
#[tauri::command]
pub fn update_tray<R: Runtime>(
    app: AppHandle<R>,
    text: String,
    playing: bool,
    timer: Option<String>,
    show_title: bool,
    labels: TrayLabels,
) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let app_name = if labels.app.is_empty() { "YoRHa FM" } else { labels.app.as_str() };
        let track = if text.is_empty() { app_name.to_string() } else { truncate(&text, 120) };
        let tooltip = match &timer {
            Some(t) => format!("⏱ {t} · {track}"),
            None => track,
        };
        tray.set_tooltip(Some(tooltip)).map_err(|e| e.to_string())?;
        #[cfg(target_os = "macos")]
        {
            // A running focus timer wins the menu bar; otherwise the playing track.
            let title = match &timer {
                Some(t) => Some(t.clone()),
                None if show_title && playing && !text.is_empty() => Some(truncate(&text, 32)),
                None => None,
            };
            tray.set_title(title).map_err(|e| e.to_string())?;
        }
        #[cfg(not(target_os = "macos"))]
        let _ = show_title;
    }
    if let Some(state) = app.try_state::<TrayState<R>>() {
        if let Some(items) = state.0.lock().unwrap().as_ref() {
            let _ = items.show.set_text(&labels.show);
            let _ = items.toggle.set_text(if playing { &labels.pause } else { &labels.play });
            let _ = items.next.set_text(&labels.next);
            let _ = items.prev.set_text(&labels.prev);
            let _ = items.quit.set_text(&labels.quit);
        }
    }
    Ok(())
}
