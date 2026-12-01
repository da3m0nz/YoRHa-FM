//! Windows: Previous, Play/Pause and Next buttons in the taskbar thumbnail
//! (the preview that shows when you point at YoRHa FM in the taskbar).
//! Clicks are sent to the web view as "media-command" events, like the media keys.

#[cfg(windows)]
mod imp {
    use std::sync::{Mutex, OnceLock};
    use tauri::{AppHandle, Emitter, Manager};
    use windows::core::{w, Interface};
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::Graphics::Gdi::{CreateBitmap, DeleteObject};
    use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
    use windows::Win32::UI::Shell::{
        DefSubclassProc, ITaskbarList3, SetWindowSubclass, TaskbarList, THBF_ENABLED, THB_ICON, THB_TOOLTIP, THB_FLAGS, THUMBBUTTON,
        THUMBBUTTONFLAGS, THUMBBUTTONMASK,
    };
    use windows::Win32::UI::WindowsAndMessaging::{CreateIconIndirect, RegisterWindowMessageW, HICON, ICONINFO, WM_COMMAND};

    const PREV: u32 = 1;
    const TOGGLE: u32 = 2;
    const NEXT: u32 = 3;
    const THBN_CLICKED: u32 = 0x1800;
    const SIZE: usize = 32;

    struct State {
        hwnd: isize,
        playing: bool,
        added: bool,
    }
    static APP: OnceLock<AppHandle> = OnceLock::new();
    static STATE: Mutex<State> = Mutex::new(State { hwnd: 0, playing: false, added: false });
    static CREATED_MSG: OnceLock<u32> = OnceLock::new();

    /// A 32×32 white glyph as an icon, drawn from a simple inside-test.
    unsafe fn glyph(inside: impl Fn(f32, f32) -> bool) -> Option<HICON> {
        let mut px = vec![0u8; SIZE * SIZE * 4];
        for y in 0..SIZE {
            for x in 0..SIZE {
                // 4×4 supersampling for smooth edges.
                let mut hits = 0;
                for sy in 0..4 {
                    for sx in 0..4 {
                        let fx = (x as f32 + (sx as f32 + 0.5) / 4.0) / SIZE as f32;
                        let fy = (y as f32 + (sy as f32 + 0.5) / 4.0) / SIZE as f32;
                        if inside(fx, fy) {
                            hits += 1;
                        }
                    }
                }
                let a = (hits * 255 / 16) as u8;
                let i = (y * SIZE + x) * 4;
                // Premultiplied BGRA, white.
                px[i] = a;
                px[i + 1] = a;
                px[i + 2] = a;
                px[i + 3] = a;
            }
        }
        let color = CreateBitmap(SIZE as i32, SIZE as i32, 1, 32, Some(px.as_ptr() as *const _));
        let mask = CreateBitmap(SIZE as i32, SIZE as i32, 1, 1, None);
        let info = ICONINFO { fIcon: true.into(), xHotspot: 0, yHotspot: 0, hbmMask: mask, hbmColor: color };
        let icon = CreateIconIndirect(&info).ok();
        let _ = DeleteObject(color.into());
        let _ = DeleteObject(mask.into());
        icon
    }

    fn tri(x: f32, y: f32, x0: f32, x1: f32, right: bool) -> bool {
        // A triangle between x0 and x1, pointing right (or left), centred vertically.
        let t = if right { (x - x0) / (x1 - x0) } else { (x1 - x) / (x1 - x0) };
        (0.0..=1.0).contains(&t) && (y - 0.5).abs() <= 0.3 * (1.0 - t)
    }
    fn bar(x: f32, y: f32, x0: f32, x1: f32) -> bool {
        x >= x0 && x <= x1 && (0.2..=0.8).contains(&y)
    }

    unsafe fn icon_for(id: u32, playing: bool) -> Option<HICON> {
        match id {
            PREV => glyph(|x, y| bar(x, y, 0.22, 0.3) || tri(x, y, 0.32, 0.78, false)),
            NEXT => glyph(|x, y| bar(x, y, 0.7, 0.78) || tri(x, y, 0.22, 0.68, true)),
            _ if playing => glyph(|x, y| bar(x, y, 0.28, 0.43) || bar(x, y, 0.57, 0.72)),
            _ => glyph(|x, y| tri(x, y, 0.3, 0.78, true)),
        }
    }

    fn tip(id: u32, playing: bool) -> &'static str {
        match id {
            PREV => "Previous",
            NEXT => "Next",
            _ if playing => "Pause",
            _ => "Play",
        }
    }

    unsafe fn buttons(playing: bool) -> [THUMBBUTTON; 3] {
        [PREV, TOGGLE, NEXT].map(|id| {
            let mut b = THUMBBUTTON {
                dwMask: THUMBBUTTONMASK(THB_ICON.0 | THB_TOOLTIP.0 | THB_FLAGS.0),
                iId: id,
                hIcon: icon_for(id, playing).unwrap_or_default(),
                dwFlags: THUMBBUTTONFLAGS(THBF_ENABLED.0),
                ..Default::default()
            };
            for (i, c) in tip(id, playing).encode_utf16().take(259).enumerate() {
                b.szTip[i] = c;
            }
            b
        })
    }

    unsafe fn taskbar() -> Option<ITaskbarList3> {
        let list: ITaskbarList3 = CoCreateInstance(&TaskbarList, None, CLSCTX_INPROC_SERVER).ok()?;
        list.HrInit().ok()?;
        Some(list)
    }

    /// Add the buttons (once per taskbar button; Windows forgets them when the button goes away).
    unsafe fn add(hwnd: HWND, playing: bool) -> bool {
        let Some(list) = taskbar() else { return false };
        list.ThumbBarAddButtons(hwnd, &buttons(playing)).is_ok()
    }

    unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM, _id: usize, _data: usize) -> LRESULT {
        if Some(&msg) == CREATED_MSG.get() {
            // The taskbar button was (re)created, e.g. after leaving the mini player.
            let playing = STATE.lock().map(|s| s.playing).unwrap_or(false);
            let ok = add(hwnd, playing);
            if let Ok(mut s) = STATE.lock() {
                s.added = ok;
            }
        } else if msg == WM_COMMAND && ((wparam.0 >> 16) as u32 & 0xffff) == THBN_CLICKED {
            let name = match (wparam.0 & 0xffff) as u32 {
                PREV => Some("prev"),
                TOGGLE => Some("toggle"),
                NEXT => Some("next"),
                _ => None,
            };
            if let (Some(name), Some(app)) = (name, APP.get()) {
                let _ = app.emit("media-command", name);
            }
            return LRESULT(0);
        }
        DefSubclassProc(hwnd, msg, wparam, lparam)
    }

    pub fn install(app: &AppHandle) {
        let Some(window) = app.get_webview_window("main") else { return };
        let Ok(hwnd) = window.hwnd() else { return };
        let _ = APP.set(app.clone());
        if let Ok(mut s) = STATE.lock() {
            s.hwnd = hwnd.0 as isize;
        }
        let app2 = app.clone();
        // The handle crosses to the main thread as a number (raw pointers aren't Send).
        let raw = hwnd.0 as isize;
        let _ = window.run_on_main_thread(move || unsafe {
            let hwnd = HWND(raw as *mut _);
            let msg = RegisterWindowMessageW(w!("TaskbarButtonCreated"));
            let _ = CREATED_MSG.set(msg);
            let _ = SetWindowSubclass(hwnd, Some(proc), 0x59_46_4d, 0);
            // The button may already exist (the window is shown).
            let ok = add(hwnd, false);
            if let Ok(mut s) = STATE.lock() {
                s.added = ok;
            }
            let _ = app2;
        });
    }

    pub fn update(app: &AppHandle, playing: bool) {
        let Some(window) = app.get_webview_window("main") else { return };
        let _ = window.run_on_main_thread(move || unsafe {
            let (hwnd, added) = match STATE.lock() {
                Ok(mut s) => {
                    if s.playing == playing && s.added {
                        return;
                    }
                    s.playing = playing;
                    (HWND(s.hwnd as *mut _), s.added)
                }
                Err(_) => return,
            };
            if hwnd.0.is_null() {
                return;
            }
            let Some(list) = taskbar() else { return };
            if added {
                let _ = list.ThumbBarUpdateButtons(hwnd, &buttons(playing));
            } else if list.ThumbBarAddButtons(hwnd, &buttons(playing)).is_ok() {
                if let Ok(mut s) = STATE.lock() {
                    s.added = true;
                }
            }
            let _ = list.cast::<ITaskbarList3>();
        });
    }
}

/// Set up the taskbar buttons (Windows only).
pub fn install(_app: &tauri::AppHandle) {
    #[cfg(windows)]
    imp::install(_app);
}

/// Play / Pause on the middle button follows the player.
#[tauri::command]
pub fn taskbar_update(_app: tauri::AppHandle, _playing: bool) {
    #[cfg(windows)]
    imp::update(&_app, _playing);
}
