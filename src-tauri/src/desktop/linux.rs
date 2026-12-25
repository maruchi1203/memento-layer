//! On X11 a window can say that it is the desktop, and the window manager keeps it at the
//! bottom. Wayland has no such request that every desktop supports, so lib.rs runs the app
//! through XWayland, where it still works.

use gtk::gdk::WindowTypeHint;
use gtk::prelude::GtkWindowExt;
use tauri::WebviewWindow;

pub fn attach(window: &WebviewWindow) -> Result<&'static str, String> {
    // GTK ignores a new size on a window that isn't resizable (tauri.conf.json says so).
    window.set_resizable(true).map_err(|e| e.to_string())?;
    set_type(window, WindowTypeHint::Desktop)?;
    super::cover_primary_monitor(window)?;
    // Clicks on the empty desktop belong to the file manager.
    window.set_ignore_cursor_events(true).map_err(|e| e.to_string())?;
    Ok("x11-desktop")
}

pub fn detach(window: &WebviewWindow) -> Result<(), String> {
    set_type(window, WindowTypeHint::Normal)?;
    super::cover_primary_monitor(window)?;
    window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())
}

/// Window managers read the type only when a window appears, so it has to be hidden and shown.
fn set_type(window: &WebviewWindow, hint: WindowTypeHint) -> Result<(), String> {
    window.hide().map_err(|e| e.to_string())?;
    window.gtk_window().map_err(|e| e.to_string())?.set_type_hint(hint);
    window.show().map_err(|e| e.to_string())
}

/// Nothing to do: the system wallpaper is still there under our window.
pub fn restore_wallpaper() {}

pub fn os_version() -> String {
    let text = std::fs::read_to_string("/etc/os-release").unwrap_or_default();
    let name = text.lines().find_map(|line| line.strip_prefix("PRETTY_NAME="));
    name.map_or("Linux".into(), |name| name.trim_matches('"').to_string())
}
