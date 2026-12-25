//! The app side of data.json: Tauri commands for the screens, and a watcher.
//! The path and the safe write live in memento-core, shared with the MCP server.
//! The app passes the JSON through as text; its shape is defined in src/lib/data.ts.

use memento_core::data::{data_path, write_text};
use memento_core::themes::{fingerprint, themes_folder};
use std::fs;
use std::path::Path;
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Emitter};

#[tauri::command]
pub fn load_data() -> Result<Option<String>, String> {
    match fs::read_to_string(data_path()?) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn save_data(app: AppHandle, json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("invalid JSON: {e}"))?;
    let path = data_path()?;
    // Only the app may create this folder; write_text explains why it never does.
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    write_text(&path, &json)?;
    let _ = app.emit("data-changed", ());
    Ok(())
}

/// Polls for edits made outside the app: data.json by the MCP server, themes by the user.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let path = match data_path() {
            Ok(p) => p,
            Err(e) => return eprintln!("[memento] not watching data.json: {e}"),
        };
        let mtime = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).ok();
        let mut last: Option<SystemTime> = mtime(&path);
        let themes = || themes_folder().map(|dir| fingerprint(&dir)).unwrap_or_default();
        let mut last_themes = themes();
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let now = mtime(&path);
            if now != last {
                last = now;
                let _ = app.emit("data-changed", ());
            }
            let now_themes = themes();
            if now_themes != last_themes {
                last_themes = now_themes;
                let _ = app.emit("themes-changed", ());
            }
        }
    });
}
