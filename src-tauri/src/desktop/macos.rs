//! macOS stacks windows by level. The desktop level is above the system wallpaper and
//! below Finder's icons, so no window has to be moved into another one.

use objc2_app_kit::{NSNormalWindowLevel, NSWindow, NSWindowCollectionBehavior};
use tauri::WebviewWindow;

#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    fn CGWindowLevelForKey(key: i32) -> i32;
}
/// kCGDesktopWindowLevelKey in CGWindowLevel.h
const DESKTOP_LEVEL_KEY: i32 = 2;

/// Both functions run on the main thread: Tauri calls setup, tray events and
/// commands that aren't async there, and AppKit allows nothing else.
fn ns_window(window: &WebviewWindow) -> Result<&NSWindow, String> {
    let raw = window.ns_window().map_err(|e| e.to_string())? as *const NSWindow;
    // Tauri keeps the NSWindow alive for as long as `window` exists.
    unsafe { raw.as_ref() }.ok_or_else(|| "no NSWindow".into())
}

pub fn attach(window: &WebviewWindow) -> Result<&'static str, String> {
    super::cover_primary_monitor(window)?;
    let ns = ns_window(window)?;
    ns.setLevel(unsafe { CGWindowLevelForKey(DESKTOP_LEVEL_KEY) } as isize);
    // On every Space, still while Mission Control moves things, and not in Cmd+`.
    ns.setCollectionBehavior(
        NSWindowCollectionBehavior::CanJoinAllSpaces
            | NSWindowCollectionBehavior::Stationary
            | NSWindowCollectionBehavior::IgnoresCycle,
    );
    // Clicks on the empty desktop belong to Finder.
    window.set_ignore_cursor_events(true).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    Ok("desktop-level")
}

pub fn detach(window: &WebviewWindow) -> Result<(), String> {
    ns_window(window)?.setLevel(NSNormalWindowLevel);
    window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())
}

/// Nothing to do: the system wallpaper is still there under our window.
pub fn restore_wallpaper() {}

pub fn os_version() -> String {
    let out = std::process::Command::new("sw_vers").arg("-productVersion").output();
    let version = out.map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string()).unwrap_or_default();
    format!("macOS {version}")
}
