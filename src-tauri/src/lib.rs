mod cast;
mod discord;
mod epg;
mod playlist;
mod remove;
mod podcast;
mod saved;
mod files;
mod icy;
mod lastfm;
mod media;
mod shortcuts;
mod spotify;
mod startup;
mod stream_proxy;
mod taskbar;
mod toast;
mod tray;
mod volume_mixer;
mod window_chrome;

use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// Release builds serve the UI from http://localhost:PORT instead of the custom
/// tauri:// scheme: YouTube's embedded player refuses pages without a regular
/// http(s) origin (error 150/153).
#[cfg(not(debug_assertions))]
const LOCALHOST_PORT: u16 = 47813;

fn main_window_url() -> WebviewUrl {
    #[cfg(debug_assertions)]
    {
        WebviewUrl::App("index.html".into())
    }
    #[cfg(not(debug_assertions))]
    {
        WebviewUrl::External(format!("http://localhost:{LOCALHOST_PORT}").parse().expect("valid url"))
    }
}

/// URL of one of the app's pages (`?toast` and so on), from the same origin as the main window.
pub(crate) fn page_url(query: &str) -> WebviewUrl {
    #[cfg(debug_assertions)]
    {
        WebviewUrl::App(format!("index.html?{query}").into())
    }
    #[cfg(not(debug_assertions))]
    {
        WebviewUrl::External(format!("http://localhost:{LOCALHOST_PORT}/?{query}").parse().expect("valid url"))
    }
}

fn create_main_window(app: &tauri::App) -> tauri::Result<()> {
    // Opened by the login item with "Start minimized" on: stay in the menu bar / tray.
    let hidden = startup::launched_at_login() && startup::start_minimized(app.handle());
    let builder = WebviewWindowBuilder::new(app, "main", main_window_url())
        .visible(!hidden)
        // The app takes no file drops; without this, Windows swallows HTML drag and drop
        // (used to reorder countries in the sidebar).
        .disable_drag_drop_handler()
        .title("YoRHa FM")
        .inner_size(1120.0, 720.0)
        .min_inner_size(380.0, 110.0)
        .center()
        .resizable(true)
        // Transparent so the mini player can fade out and use its own opacity setting.
        // The full window paints its own opaque background.
        .transparent(true);

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        // Sit the traffic lights inside the sidebar's header, clear of its rounded corner.
        .traffic_light_position(tauri::LogicalPosition::new(window_chrome::TRAFFIC_LIGHTS.0, window_chrome::TRAFFIC_LIGHTS.1));
    #[cfg(not(target_os = "macos"))]
    let builder = builder.decorations(false);

    builder.build()?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        // Must come first: a second launch focuses the running app instead.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| tray::show_main(app)))
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![startup::AUTOSTART_ARG]),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(shortcuts::plugin());

    #[cfg(not(debug_assertions))]
    let builder = builder.plugin(tauri_plugin_localhost::Builder::new(LOCALHOST_PORT).build());

    let app = builder
        .invoke_handler(tauri::generate_handler![
            remove::remove_app,
            icy::icy_title,
            tray::update_tray,
            discord::discord_update,
            discord::discord_status,
            lastfm::lastfm_info,
            lastfm::lastfm_begin_auth,
            lastfm::lastfm_complete_auth,
            lastfm::lastfm_logout,
            lastfm::lastfm_now_playing,
            lastfm::lastfm_scrobble,
            lastfm::lastfm_love,
            window_chrome::set_window_buttons_hidden,
            media::media_update,
            startup::get_start_minimized,
            startup::install_stamp,
            stream_proxy::stream_proxy_port,
            taskbar::taskbar_update,
            epg::epg_programmes,
            playlist::tv_playlist,
            playlist::tv_parse,
            playlist::tv_forget,
            playlist::tv_check,
            playlist::tv_check_cancel,
            podcast::podcast_feed,
            saved::record_start,
            saved::record_stop,
            saved::record_status,
            saved::podcast_download,
            saved::podcast_download_cancel,
            saved::media_exists,
            saved::media_delete,
            saved::media_reveal,
            saved::media_folder,
            cast::cast_discover,
            cast::cast_play,
            cast::cast_stop,
            spotify::spotify_info,
            spotify::spotify_login,
            spotify::spotify_logout,
            spotify::spotify_save,
            startup::set_start_minimized,
            files::write_text_file,
            files::read_text_file,
            files::write_binary_file,
            toast::show_toast,
            toast::toast_clicked,
            shortcuts::show_main_window,
        ])
        .setup(|app| {
            create_main_window(app)?;
            // Opened at login and kept in the menu bar: no Dock icon until the window opens.
            if !app.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(true)) {
                tray::set_dock_visible(app.handle(), false);
            }
            toast::create(app)?;
            tray::create(app.handle())?;
            media::register(app.handle());
            app.manage(discord::start());
            app.manage(lastfm::load(app.handle()));
            startup::refresh_login_item(app.handle());
            volume_mixer::start();
            saved::init(app.handle());
            stream_proxy::start();
            taskbar::install(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            // macOS lays out the title bar again after these: keep the traffic lights in place.
            if window.label() == "main"
                && matches!(
                    event,
                    tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Focused(_) | tauri::WindowEvent::ScaleFactorChanged { .. } | tauri::WindowEvent::ThemeChanged(_)
                )
            {
                if let Some(w) = window.app_handle().get_webview_window("main") {
                    window_chrome::place_traffic_lights(&w);
                }
            }
            // Closing the window keeps the music playing in the tray / menu bar.
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    tray::hide_main(window.app_handle());
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building YoRHa FM");

    app.run(|_app, _event| {
        // Clicking the Dock icon brings the hidden window back.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _event {
            tray::show_main(_app);
        }
    });
}
