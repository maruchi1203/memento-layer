//! Puts a window behind the desktop icons, the way live-wallpaper apps do.
//!
//! Explorer has two layouts for the desktop, and we have to handle both:
//! - Windows 11 24H2 and later: `Progman` owns two children, `SHELLDLL_DefView`
//!   (the icons) on top and `WorkerW` (the static wallpaper) below. We slot our
//!   window between them as a third, layered child of `Progman`.
//! - Before 24H2: after message 0x052C, Explorer splits off a top-level `WorkerW`
//!   that sits behind the one hosting the icons. We become a child of that one.

use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::*;
use windows::core::{BOOL, w};
use tauri::WebviewWindow;

/// Undocumented message that makes Explorer create the wallpaper `WorkerW`.
const SPAWN_WORKERW: u32 = 0x052C;

fn hwnd_of(window: &WebviewWindow) -> Result<HWND, String> {
    Ok(HWND(window.hwnd().map_err(|e| e.to_string())?.0))
}

pub fn attach(window: &WebviewWindow) -> Result<&'static str, String> {
    let hwnd = hwnd_of(window)?;
    unsafe {
        let progman = FindWindowW(w!("Progman"), None).map_err(|e| format!("Progman: {e}"))?;
        let mut result = 0usize;
        SendMessageTimeoutW(progman, SPAWN_WORKERW, WPARAM(0xD), LPARAM(0x1), SMTO_NORMAL, 1000, Some(&mut result));
        SendMessageTimeoutW(progman, SPAWN_WORKERW, WPARAM(0), LPARAM(0), SMTO_NORMAL, 1000, Some(&mut result));

        let mode = match FindWindowExW(Some(progman), None, w!("WorkerW"), None) {
            Ok(workerw) => {
                // 24H2+: a child of Progman only composes if it is layered.
                let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED.0 as isize);
                SetLayeredWindowAttributes(hwnd, COLORREF(0), 255, LWA_ALPHA).map_err(|e| e.to_string())?;
                SetParent(hwnd, Some(progman)).map_err(|e| format!("SetParent: {e}"))?;
                let flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
                if let Ok(icons) = FindWindowExW(Some(progman), None, w!("SHELLDLL_DefView"), None) {
                    let _ = SetWindowPos(hwnd, Some(icons), 0, 0, 0, 0, flags);
                }
                let _ = SetWindowPos(workerw, Some(hwnd), 0, 0, 0, 0, flags);
                "progman-child"
            }
            Err(_) => {
                let mut target = HWND::default();
                let _ = EnumWindows(Some(find_legacy_workerw), LPARAM(&mut target as *mut HWND as isize));
                if target.is_invalid() {
                    return Err("could not find the desktop WorkerW".into());
                }
                SetParent(hwnd, Some(target)).map_err(|e| format!("SetParent: {e}"))?;
                "legacy-workerw"
            }
        };

        // Child coordinates are relative to the parent, which spans the whole
        // virtual screen. Cover the primary monitor, which starts at (0,0) in screen space.
        let x = -GetSystemMetrics(SM_XVIRTUALSCREEN);
        let y = -GetSystemMetrics(SM_YVIRTUALSCREEN);
        let (cx, cy) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
        SetWindowPos(hwnd, None, x, y, cx, cy, SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW)
            .map_err(|e| e.to_string())?;
        Ok(mode)
    }
}

/// The reverse of `attach`: makes the window an ordinary top-level window over the
/// primary monitor, so it can take clicks and typing (edit mode). `attach` puts it back.
pub fn detach(window: &WebviewWindow) -> Result<(), String> {
    let hwnd = hwnd_of(window)?;
    unsafe {
        SetParent(hwnd, None).map_err(|e| format!("SetParent: {e}"))?;
        // Top-level coordinates are screen coordinates: the primary monitor starts at (0,0).
        let (cx, cy) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
        SetWindowPos(hwnd, Some(HWND_TOP), 0, 0, cx, cy, SWP_SHOWWINDOW).map_err(|e| e.to_string())?;
        // A window may only take the foreground from the process that has it; the
        // hotkey or tray click that got us here gives this process that right.
        let _ = SetForegroundWindow(hwnd);
    }
    Ok(())
}

unsafe extern "system" fn find_legacy_workerw(top: HWND, out: LPARAM) -> BOOL {
    unsafe {
        if FindWindowExW(Some(top), None, w!("SHELLDLL_DefView"), None).is_ok() {
            // The wallpaper WorkerW is the next top-level WorkerW after the icon host.
            if let Ok(worker) = FindWindowExW(None, Some(top), w!("WorkerW"), None) {
                *(out.0 as *mut HWND) = worker;
                return BOOL(0);
            }
        }
    }
    BOOL(1)
}

/// The build number tells versions apart: 19045 is Win10 22H2, 26100 is Win11 24H2.
/// Only shown to the user: `attach` decides by the window layout it finds, not by this number.
pub fn os_version() -> String {
    use windows::Win32::System::Registry::{HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RegGetValueW};
    let mut buf = [0u16; 32];
    let mut bytes = (buf.len() * 2) as u32;
    let status = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            w!(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion"),
            w!("CurrentBuildNumber"),
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr() as *mut _),
            Some(&mut bytes),
        )
    };
    if status.is_err() {
        return "Windows".into();
    }
    let chars = (bytes as usize / 2).saturating_sub(1); // drop the trailing NUL
    format!("Windows build {}", String::from_utf16_lossy(&buf[..chars]))
}

/// Re-applies the user's own wallpaper so Explorer repaints over our last frame on exit.
pub fn restore_wallpaper() {
    use windows::Win32::UI::WindowsAndMessaging::{SPI_GETDESKWALLPAPER, SPI_SETDESKWALLPAPER, SystemParametersInfoW};
    let mut buf = [0u16; 260];
    unsafe {
        let got = SystemParametersInfoW(
            SPI_GETDESKWALLPAPER,
            buf.len() as u32,
            Some(buf.as_mut_ptr() as *mut _),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        );
        if got.is_ok() {
            let _ = SystemParametersInfoW(
                SPI_SETDESKWALLPAPER,
                0,
                Some(buf.as_mut_ptr() as *mut _),
                SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
            );
        }
    }
}
