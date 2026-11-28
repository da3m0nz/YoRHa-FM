//! Window chrome tweaks for the mini player.

use tauri::{Runtime, WebviewWindow};

/// Hide (or show again) the macOS traffic-light buttons. The mini player has
/// no close / minimize / zoom buttons; it only has its own "expand" button.
#[tauri::command]
pub fn set_window_buttons_hidden<R: Runtime>(window: WebviewWindow<R>, hidden: bool) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let w = window.clone();
        window
            .run_on_main_thread(move || {
                let Ok(ptr) = w.ns_window() else { return };
                // SAFETY: `ptr` is this window's live NSWindow, used on the main thread.
                // NSWindowButton: 0 = close, 1 = miniaturize, 2 = zoom.
                unsafe {
                    let ns_window = &*(ptr as *const objc2::runtime::AnyObject);
                    for kind in 0usize..3 {
                        let button: *mut objc2::runtime::AnyObject = objc2::msg_send![ns_window, standardWindowButton: kind];
                        if let Some(button) = button.as_ref() {
                            let _: () = objc2::msg_send![button, setHidden: hidden];
                        }
                    }
                }
            })
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (window, hidden);
    Ok(())
}
