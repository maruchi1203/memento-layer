//! Puts a window behind the desktop icons, and pulls it out again for editing.
//! Every system does this its own way, so each has a file with the same functions:
//!
//! - `attach(&window)`: behind the icons, covering the primary monitor. Returns how it went.
//! - `detach(&window)`: an ordinary window that takes clicks and typing. `attach` undoes it.
//! - `restore_wallpaper()`: cleans up on exit.
//! - `os_version()`: for bug reports only.

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "linux")]
pub use linux::*;
#[cfg(target_os = "macos")]
pub use macos::*;
#[cfg(windows)]
pub use windows::*;

/// Moves the window over the whole primary monitor. Windows needs its own way, because
/// there the window is a child of the desktop.
#[cfg(not(windows))]
fn cover_primary_monitor(window: &tauri::WebviewWindow) -> Result<(), String> {
    let monitor = window.primary_monitor().map_err(|e| e.to_string())?.ok_or("no primary monitor")?;
    window.set_position(*monitor.position()).map_err(|e| e.to_string())?;
    window.set_size(*monitor.size()).map_err(|e| e.to_string())
}
