//! Windows: show YoRHa FM's name and icon in the Volume Mixer.
//!
//! The sound comes from WebView2 helper processes (children of this app), so
//! Windows would list it as "Microsoft Edge WebView2". Every few seconds this
//! finds the audio sessions that belong to our process tree and gives them the
//! app's name and icon.

#[cfg(windows)]
pub fn start() {
    std::thread::spawn(|| {
        // SAFETY: COM is initialised once for this thread and used only here.
        unsafe {
            let _ = windows::Win32::System::Com::CoInitializeEx(None, windows::Win32::System::Com::COINIT_MULTITHREADED);
        }
        loop {
            // SAFETY: plain COM and Toolhelp calls on this thread.
            let _ = unsafe { imp::label_sessions() };
            std::thread::sleep(std::time::Duration::from_secs(4));
        }
    });
}

#[cfg(not(windows))]
pub fn start() {}

#[cfg(windows)]
mod imp {
    use std::collections::HashMap;
    use windows::core::{Interface, HSTRING};
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::Media::Audio::{
        eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
    };
    use windows::Win32::System::Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL};
    use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};

    const NAME: &str = "YoRHa FM";

    /// Process id → parent process id, for every running process.
    unsafe fn parents() -> HashMap<u32, u32> {
        let mut map = HashMap::new();
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return map };
        let mut entry = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        if Process32FirstW(snap, &mut entry).is_ok() {
            loop {
                map.insert(entry.th32ProcessID, entry.th32ParentProcessID);
                if Process32NextW(snap, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snap);
        map
    }

    fn is_ours(pid: u32, me: u32, parents: &HashMap<u32, u32>) -> bool {
        let mut p = pid;
        // WebView2's audio runs a few levels below the app; stop on loops or the root.
        for _ in 0..8 {
            if p == me {
                return true;
            }
            match parents.get(&p) {
                Some(&parent) if parent != 0 && parent != p => p = parent,
                _ => return false,
            }
        }
        false
    }

    pub unsafe fn label_sessions() -> windows::core::Result<()> {
        let me = std::process::id();
        let parents = parents();
        let icon = std::env::current_exe().map(|p| format!("{},0", p.display())).unwrap_or_default();
        let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let list = devices.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
        for d in 0..list.GetCount()? {
            let Ok(device) = list.Item(d) else { continue };
            let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { continue };
            let Ok(sessions) = manager.GetSessionEnumerator() else { continue };
            for i in 0..sessions.GetCount().unwrap_or(0) {
                let Ok(session) = sessions.GetSession(i) else { continue };
                let Ok(session) = session.cast::<IAudioSessionControl2>() else { continue };
                let Ok(pid) = session.GetProcessId() else { continue };
                if pid == 0 || !is_ours(pid, me, &parents) {
                    continue;
                }
                let current = session.GetDisplayName().ok().map(|s| {
                    let name = s.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(s.0 as _));
                    name
                });
                if current.as_deref() != Some(NAME) {
                    let _ = session.SetDisplayName(&HSTRING::from(NAME), std::ptr::null());
                    if !icon.is_empty() {
                        let _ = session.SetIconPath(&HSTRING::from(icon.as_str()), std::ptr::null());
                    }
                }
            }
        }
        Ok(())
    }
}
