mod desktop;
mod mcp;
mod store;

pub use mcp::run_mcp;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

fn show_panel(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("panel") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

/// How the last attach went, e.g. "progman-child" or "failed: ...". Shown on screen for bug reports.
struct AttachStatus(Mutex<String>);

fn attach_wallpaper(app: &AppHandle) -> Result<&'static str, String> {
    let result = app
        .get_webview_window("wallpaper")
        .ok_or_else(|| "no wallpaper window".to_string())
        .and_then(|w| w.hwnd().map_err(|e| e.to_string()))
        .and_then(|hwnd| desktop::attach(hwnd.0 as isize));
    let text = match &result {
        Ok(mode) => mode.to_string(),
        Err(e) => format!("failed: {e}"),
    };
    eprintln!("[memento] attach: {text}");
    *app.state::<AttachStatus>().0.lock().unwrap() = text;
    let _ = app.emit("attach-changed", ());
    result
}

#[tauri::command]
fn reattach(app: AppHandle) -> Result<String, String> {
    attach_wallpaper(&app).map(str::to_string)
}

#[derive(serde::Serialize)]
struct AttachInfo {
    mode: String,
    build: String,
}

#[tauri::command]
fn attach_info(app: AppHandle) -> AttachInfo {
    AttachInfo {
        mode: app.state::<AttachStatus>().0.lock().unwrap().clone(),
        build: desktop::windows_build(),
    }
}

/// Whether the wallpaper is pulled out from behind the icons for editing.
struct EditMode(Mutex<bool>);

/// Ctrl+Alt+M. Win+Alt combos are avoided: Game Bar owns several of them.
const EDIT_SHORTCUT: (Modifiers, Code) = (Modifiers::CONTROL.union(Modifiers::ALT), Code::KeyM);

fn set_edit_mode(app: &AppHandle, on: bool) -> Result<(), String> {
    let w = app.get_webview_window("wallpaper").ok_or("no wallpaper window")?;
    if on {
        let hwnd = w.hwnd().map_err(|e| e.to_string())?;
        desktop::detach(hwnd.0 as isize)?;
        let _ = w.set_focus();
    } else {
        attach_wallpaper(app)?;
    }
    *app.state::<EditMode>().0.lock().unwrap() = on;
    let _ = app.emit("edit-mode", on);
    Ok(())
}

fn toggle_edit_mode(app: &AppHandle) {
    let on = !*app.state::<EditMode>().0.lock().unwrap();
    if let Err(e) = set_edit_mode(app, on) {
        eprintln!("[memento] edit mode: {e}");
    }
}

#[tauri::command]
fn edit_mode(app: AppHandle, on: bool) -> Result<(), String> {
    set_edit_mode(&app, on)
}

#[tauri::command]
fn is_edit_mode(app: AppHandle) -> bool {
    *app.state::<EditMode>().0.lock().unwrap()
}

fn quit(app: &AppHandle) {
    desktop::restore_wallpaper();
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AttachStatus(Mutex::new("not attached yet".into())))
        .manage(EditMode(Mutex::new(false)))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    let (mods, key) = EDIT_SHORTCUT;
                    if shortcut.matches(mods, key) && event.state() == ShortcutState::Pressed {
                        toggle_edit_mode(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            store::load_data,
            store::save_data,
            reattach,
            attach_info,
            edit_mode,
            is_edit_mode
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = attach_wallpaper(&handle);
            store::watch(handle.clone());
            let (mods, key) = EDIT_SHORTCUT;
            if let Err(e) = app.global_shortcut().register(Shortcut::new(Some(mods), key)) {
                // Another app may own the combo; the tray menu still works.
                eprintln!("[memento] could not register Ctrl+Alt+M: {e}");
            }

            let open = MenuItem::with_id(app, "open", "메모 · 설정 열기", true, None::<&str>)?;
            let edit = MenuItem::with_id(app, "edit", "바탕화면에서 편집 (Ctrl+Alt+M)", true, None::<&str>)?;
            let again = MenuItem::with_id(app, "reattach", "바탕화면에 다시 붙이기", true, None::<&str>)?;
            let exit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &edit, &again, &exit])?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().cloned().expect("no icon"))
                .tooltip("Memento Layer")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => show_panel(app),
                    "edit" => toggle_edit_mode(app),
                    "reattach" => {
                        let _ = attach_wallpaper(app);
                    }
                    "quit" => quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        show_panel(tray.app_handle());
                    }
                })
                .build(app)?;

            // First run: nothing to count down from yet, so ask for a birth date.
            if !memento_core::data::data_path().is_ok_and(|p| p.exists()) {
                show_panel(&handle);
            }
            Ok(())
        })
        .on_window_event(|win, ev| {
            // Closing the panel only hides it; the wallpaper keeps running from the tray.
            if let WindowEvent::CloseRequested { api, .. } = ev {
                if win.label() == "panel" {
                    api.prevent_close();
                    let _ = win.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
