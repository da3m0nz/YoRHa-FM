//! System media controls on macOS: the Now Playing widget in Control Center /
//! the menu bar, and the keyboard and headphone play/pause/next/previous keys.
//!
//! The web view's Media Session API doesn't reach MediaRemote from a WKWebView
//! app, so the app publishes Now Playing info and listens for remote commands
//! itself. Commands are sent to the web view as a "media-command" event.
//! On Windows the web view's Media Session already covers this.

#[cfg(target_os = "macos")]
mod mac {
    use block2::RcBlock;
    use objc2::runtime::AnyObject;
    use objc2_foundation::{NSMutableDictionary, NSNumber, NSString};
    use objc2_media_player::{
        MPMediaItemPropertyAlbumTitle, MPMediaItemPropertyArtist, MPMediaItemPropertyTitle, MPNowPlayingInfoCenter,
        MPNowPlayingInfoPropertyIsLiveStream, MPNowPlayingPlaybackState, MPRemoteCommand, MPRemoteCommandCenter,
        MPRemoteCommandEvent, MPRemoteCommandHandlerStatus,
    };
    use std::ptr::NonNull;
    use tauri::{AppHandle, Emitter};

    fn on(command: &MPRemoteCommand, app: &AppHandle, name: &'static str) {
        let app = app.clone();
        let handler = RcBlock::new(move |_e: NonNull<MPRemoteCommandEvent>| {
            let _ = app.emit("media-command", name);
            MPRemoteCommandHandlerStatus::Success
        });
        unsafe {
            command.setEnabled(true);
            // The command center keeps its own reference to the handler.
            let _ = command.addTargetWithHandler(&handler);
        }
    }

    pub fn register(app: &AppHandle) {
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || unsafe {
            let center = MPRemoteCommandCenter::sharedCommandCenter();
            on(&center.togglePlayPauseCommand(), &handle, "toggle");
            on(&center.playCommand(), &handle, "play");
            on(&center.pauseCommand(), &handle, "pause");
            on(&center.nextTrackCommand(), &handle, "next");
            on(&center.previousTrackCommand(), &handle, "prev");
        });
    }

    pub fn update(app: &AppHandle, title: String, artist: String, album: String, playing: bool, active: bool) {
        let _ = app.run_on_main_thread(move || unsafe {
            let center = MPNowPlayingInfoCenter::defaultCenter();
            if !active {
                center.setNowPlayingInfo(None);
                center.setPlaybackState(MPNowPlayingPlaybackState::Stopped);
                return;
            }
            let info: objc2::rc::Retained<NSMutableDictionary<NSString, AnyObject>> = NSMutableDictionary::new();
            let title = NSString::from_str(&title);
            let artist = NSString::from_str(&artist);
            let album = NSString::from_str(&album);
            let live = NSNumber::new_bool(true);
            info.insert(MPMediaItemPropertyTitle, &*title);
            info.insert(MPMediaItemPropertyArtist, &*artist);
            info.insert(MPMediaItemPropertyAlbumTitle, &*album);
            info.insert(MPNowPlayingInfoPropertyIsLiveStream, &*live);
            center.setNowPlayingInfo(Some(&info));
            center.setPlaybackState(if playing {
                MPNowPlayingPlaybackState::Playing
            } else {
                MPNowPlayingPlaybackState::Paused
            });
        });
    }
}

pub fn register(_app: &tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    mac::register(_app);
}

/// Publish what's playing to the system (macOS Now Playing). No-op elsewhere.
#[tauri::command]
pub fn media_update(_app: tauri::AppHandle, title: String, artist: String, album: String, playing: bool, active: bool) {
    #[cfg(target_os = "macos")]
    mac::update(&_app, title, artist, album, playing, active);
    #[cfg(not(target_os = "macos"))]
    let _ = (title, artist, album, playing, active);
}
