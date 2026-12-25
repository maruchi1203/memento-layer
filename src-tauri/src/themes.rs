//! Tauri commands for the user's theme folder. Reading it lives in memento-core.

use memento_core::themes::{ThemeFile, prepare, read_themes, themes_folder};

#[tauri::command]
pub fn list_themes() -> Result<Vec<ThemeFile>, String> {
    Ok(read_themes(&themes_folder()?))
}

#[cfg(windows)]
const FILE_MANAGER: &str = "explorer";
#[cfg(target_os = "macos")]
const FILE_MANAGER: &str = "open";
#[cfg(target_os = "linux")]
const FILE_MANAGER: &str = "xdg-open";

/// Shows the folder in the file manager, making it the first time.
#[tauri::command]
pub fn open_themes_folder() -> Result<(), String> {
    let dir = themes_folder()?;
    prepare(&dir).map_err(|e| format!("테마 폴더를 만들 수 없어요: {e}"))?;
    std::process::Command::new(FILE_MANAGER).arg(&dir).spawn().map_err(|e| format!("폴더를 열 수 없어요: {e}"))?;
    Ok(())
}
