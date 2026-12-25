//! The global shortcut that opens and closes edit mode. The user can change it.

use std::sync::Mutex;
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

/// Control+Option+M on a Mac. Win+Alt combos are avoided (Game Bar owns several of them),
/// and so is Cmd+Option+M (minimizes every window). src/lib/shortcut.ts has the same default.
const DEFAULT: &str = "Ctrl+Alt+KeyM";

/// The one that is registered now, or `None` when that failed.
pub struct EditShortcut(pub Mutex<Option<Shortcut>>);

/// Registers the shortcut from data.json. The tray menu still works if this fails.
pub fn register_saved(app: &AppHandle) {
    let data = memento_core::data::data_path().and_then(|path| memento_core::data::read(&path)).unwrap_or_default();
    let keys = data.extra.get("shortcut").and_then(|v| v.as_str()).unwrap_or(DEFAULT);
    if let Err(e) = replace(app, keys) {
        eprintln!("[memento] shortcut {keys}: {e}");
    }
}

/// Called by the settings window before it saves, so a combo that can't work is never saved.
#[tauri::command]
pub fn set_shortcut(app: AppHandle, keys: String) -> Result<(), String> {
    replace(&app, &keys)
}

#[tauri::command]
pub fn shortcut_works(app: AppHandle) -> bool {
    app.state::<EditShortcut>().0.lock().unwrap().is_some()
}

fn replace(app: &AppHandle, keys: &str) -> Result<(), String> {
    let next: Shortcut = keys.parse().map_err(|_| "쓸 수 없는 단축키예요.")?;
    let state = app.state::<EditShortcut>();
    let mut current = state.0.lock().unwrap();
    if *current == Some(next) {
        return Ok(());
    }
    // The new one first: if another app owns it, the old one must keep working.
    app.global_shortcut().register(next).map_err(|_| "다른 앱이 이미 쓰고 있는 단축키예요.")?;
    if let Some(old) = current.replace(next) {
        let _ = app.global_shortcut().unregister(old);
    }
    Ok(())
}
