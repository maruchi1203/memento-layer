//! The whole app state is one JSON file, shared with the MCP server (mcp/server.ts).
//! Rust treats it as opaque text; its shape lives in src/lib/data.ts.

use std::fs;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Emitter, Manager};

pub fn data_path(app: &AppHandle) -> PathBuf {
    if let Ok(p) = std::env::var("MEMENTO_DATA") {
        return p.into();
    }
    // %APPDATA%\com.mementolayer.app\data.json, which mcp/store.ts must also resolve to.
    app.path().app_data_dir().expect("no app data dir").join("data.json")
}

#[tauri::command]
pub fn load_data(app: AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(data_path(&app)) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn save_data(app: AppHandle, json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("invalid JSON: {e}"))?;
    let path = data_path(&app);
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    // Write then rename, so the MCP server never reads a half-written file.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    let _ = app.emit("data-changed", ());
    Ok(())
}

/// Polls the file's mtime so edits made by the MCP server show up on the wallpaper.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let path = data_path(&app);
        let mtime = |p: &PathBuf| fs::metadata(p).and_then(|m| m.modified()).ok();
        let mut last: Option<SystemTime> = mtime(&path);
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let now = mtime(&path);
            if now != last {
                last = now;
                let _ = app.emit("data-changed", ());
            }
        }
    });
}
