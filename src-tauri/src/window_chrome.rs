//! Window chrome: the macOS traffic-light buttons.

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
                    if !hidden {
                        place_buttons(ns_window);
                    }
                }
            })
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (window, hidden);
    Ok(())
}

/// Where the traffic lights sit: inside the sidebar's header, clear of its rounded corner.
#[cfg(target_os = "macos")]
pub const TRAFFIC_LIGHTS: (f64, f64) = (24.0, 26.0);

#[cfg(target_os = "macos")]
#[repr(C)]
#[derive(Clone, Copy)]
struct Point {
    x: f64,
    y: f64,
}
#[cfg(target_os = "macos")]
#[repr(C)]
#[derive(Clone, Copy)]
struct Size {
    width: f64,
    height: f64,
}
#[cfg(target_os = "macos")]
#[repr(C)]
#[derive(Clone, Copy)]
struct Rect {
    origin: Point,
    size: Size,
}
#[cfg(target_os = "macos")]
mod encode {
    use super::{Point, Rect, Size};
    use objc2::encode::{Encode, Encoding, RefEncode};
    // SAFETY: the same layout as CGPoint / CGSize / CGRect on 64-bit macOS.
    unsafe impl Encode for Point {
        const ENCODING: Encoding = Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl RefEncode for Point {
        const ENCODING_REF: Encoding = Encoding::Pointer(&<Self as Encode>::ENCODING);
    }
    unsafe impl Encode for Size {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl RefEncode for Size {
        const ENCODING_REF: Encoding = Encoding::Pointer(&<Self as Encode>::ENCODING);
    }
    unsafe impl Encode for Rect {
        const ENCODING: Encoding = Encoding::Struct("CGRect", &[Point::ENCODING, Size::ENCODING]);
    }
    unsafe impl RefEncode for Rect {
        const ENCODING_REF: Encoding = Encoding::Pointer(&<Self as Encode>::ENCODING);
    }
}

/// Move the traffic lights to `TRAFFIC_LIGHTS`. macOS lays the title bar out again
/// after a resize, full screen or the mini player, so this runs after each of those.
///
/// SAFETY: `ns_window` must be a live NSWindow, used on the main thread.
#[cfg(target_os = "macos")]
unsafe fn place_buttons(ns_window: &objc2::runtime::AnyObject) {
    use objc2::msg_send;
    use objc2::runtime::AnyObject;
    let (x, y) = TRAFFIC_LIGHTS;
    let close: *mut AnyObject = msg_send![ns_window, standardWindowButton: 0usize];
    let mini: *mut AnyObject = msg_send![ns_window, standardWindowButton: 1usize];
    let zoom: *mut AnyObject = msg_send![ns_window, standardWindowButton: 2usize];
    let (Some(close), Some(mini), Some(zoom)) = (close.as_ref(), mini.as_ref(), zoom.as_ref()) else { return };
    // The buttons live in a title bar view, inside a container that spans the window's top.
    let bar: *mut AnyObject = msg_send![close, superview];
    let Some(bar) = bar.as_ref() else { return };
    let container: *mut AnyObject = msg_send![bar, superview];
    let Some(container) = container.as_ref() else { return };

    let close_frame: Rect = msg_send![close, frame];
    let mini_frame: Rect = msg_send![mini, frame];
    let window_frame: Rect = msg_send![ns_window, frame];
    let height = close_frame.size.height + y;
    let mut bar_frame: Rect = msg_send![container, frame];
    bar_frame.size.height = height;
    bar_frame.origin.y = window_frame.size.height - height;
    let _: () = msg_send![container, setFrame: bar_frame];

    let gap = mini_frame.origin.x - close_frame.origin.x;
    for (i, button) in [close, mini, zoom].into_iter().enumerate() {
        let mut frame: Rect = msg_send![button, frame];
        frame.origin.x = x + i as f64 * gap;
        let _: () = msg_send![button, setFrameOrigin: frame.origin];
    }
}

/// Put the traffic lights back in place (see `place_buttons`).
pub fn place_traffic_lights<R: Runtime>(window: &WebviewWindow<R>) {
    #[cfg(target_os = "macos")]
    {
        let w = window.clone();
        let _ = window.run_on_main_thread(move || {
            let Ok(ptr) = w.ns_window() else { return };
            // SAFETY: `ptr` is this window's live NSWindow, used on the main thread.
            unsafe { place_buttons(&*(ptr as *const objc2::runtime::AnyObject)) }
        });
    }
    #[cfg(not(target_os = "macos"))]
    let _ = window;
}
