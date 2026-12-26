//! Starting with the computer. On unless the user turns it off.

use memento_core::data::{data_path, read};
use tauri::AppHandle;
use tauri_plugin_autostart::ManagerExt;

/// `npm run app` builds an exe that only works next to the dev server, so it is never registered.
const DEV: bool = cfg!(debug_assertions);

/// Registers the app if that never happened, or if reinstalling removed the entry.
pub fn restore(app: &AppHandle) {
    if DEV || !wanted() || registered(app) {
        return;
    }
    if let Err(e) = app.autolaunch().enable() {
        eprintln!("[memento] autostart: {e}");
    }
}

/// The choice saved in data.json. No file yet is a first run; a damaged one is left alone,
/// because the user may have turned this off.
fn wanted() -> bool {
    let Ok(path) = data_path() else { return false };
    match read(&path) {
        Ok(data) => data.extra.get("autostart").and_then(|v| v.as_bool()).unwrap_or(true),
        Err(_) => !path.exists(),
    }
}

/// Whether there is an entry at all, also one that was switched off in Task Manager.
/// `enable()` would switch that one back on.
#[cfg(windows)]
fn registered(app: &AppHandle) -> bool {
    use windows::Win32::System::Registry::{HKEY_CURRENT_USER, RRF_RT_REG_SZ, RegGetValueW};
    use windows::core::{HSTRING, w};
    // The plugin and the uninstaller use the product name too.
    let name = HSTRING::from(app.package_info().name.as_str());
    let run = w!(r"SOFTWARE\Microsoft\Windows\CurrentVersion\Run");
    unsafe { RegGetValueW(HKEY_CURRENT_USER, run, &name, RRF_RT_REG_SZ, None, None, None) }.is_ok()
}

#[cfg(not(windows))]
fn registered(app: &AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
pub fn autostart_enabled(app: AppHandle) -> bool {
    !DEV && app.autolaunch().is_enabled().unwrap_or(false)
}

/// The settings window saves the choice after this succeeds.
#[tauri::command]
pub fn set_autostart(app: AppHandle, on: bool) -> Result<(), String> {
    if DEV {
        return Err("개발용 실행에서는 바꿀 수 없어요.".into());
    }
    let result = if on { app.autolaunch().enable() } else { app.autolaunch().disable() };
    result.map_err(|e| format!("자동 시작을 바꿀 수 없어요: {e}"))
}
