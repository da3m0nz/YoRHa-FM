/// The app's own commands. Because release builds load the UI from
/// http://localhost (a "remote" origin to Tauri), every one of these must be
/// listed here and allowed in capabilities/default.json, or calls are rejected.
const COMMANDS: &[&str] = &[
    "remove_app",
    "icy_title",
    "update_tray",
    "discord_update",
    "discord_status",
    "lastfm_info",
    "lastfm_begin_auth",
    "lastfm_complete_auth",
    "lastfm_logout",
    "lastfm_now_playing",
    "lastfm_scrobble",
    "lastfm_love",
    "set_window_buttons_hidden",
    "media_update",
    "get_start_minimized",
    "install_stamp",
    "set_start_minimized",
    "write_text_file",
    "read_text_file",
    "write_binary_file",
    "show_toast",
    "toast_clicked",
    "show_main_window",
    "media_folder",
    "media_reveal",
    "media_delete",
    "media_exists",
    "podcast_download_cancel",
    "podcast_download",
    "record_status",
    "record_stop",
    "record_start",
    "tv_forget",
    "podcast_feed",
    "tv_check_cancel",
    "tv_check",
    "tv_parse",
    "tv_playlist",
    "spotify_save",
    "spotify_logout",
    "spotify_login",
    "spotify_info",
    "cast_stop",
    "cast_play",
    "cast_discover",
    "epg_programmes",
    "taskbar_update",
    "stream_proxy_port",
];

fn main() {
    // The Last.fm secret is compiled in from the environment (see src/lastfm.rs).
    println!("cargo:rerun-if-env-changed=LASTFM_API_SECRET");
    println!("cargo:rerun-if-env-changed=SPOTIFY_CLIENT_ID");
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run tauri-build");
}
