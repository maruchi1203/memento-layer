mod autostart;
mod desktop;
mod mcp;
mod shortcut;
mod store;
mod themes;

pub use mcp::run_mcp;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_global_shortcut::ShortcutState;

/// At login the desktop may not be ready for a wallpaper yet, so a failed start is retried.
fn attach_when_ready(app: AppHandle) {
    std::thread::spawn(move || {
        for _ in 0..30 {
            std::thread::sleep(std::time::Duration::from_secs(1));
            let (tx, rx) = std::sync::mpsc::channel();
            let handle = app.clone();
            // Windows may only be touched from the main thread.
            let _ = app.run_on_main_thread(move || {
                let _ = tx.send(attach_wallpaper(&handle).is_ok());
            });
            if rx.recv().unwrap_or(true) {
                return;
            }
        }
    });
}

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
        .and_then(|w| desktop::attach(&w));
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
    os: String,
}

#[tauri::command]
fn attach_info(app: AppHandle) -> AttachInfo {
    AttachInfo {
        mode: app.state::<AttachStatus>().0.lock().unwrap().clone(),
        os: desktop::os_version(),
    }
}

/// Whether the wallpaper is pulled out from behind the icons for editing.
struct EditMode(Mutex<bool>);

fn set_edit_mode(app: &AppHandle, on: bool) -> Result<(), String> {
    let w = app.get_webview_window("wallpaper").ok_or("no wallpaper window")?;
    if on {
        desktop::detach(&w)?;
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
    // Native Wayland can't put a window under the others (see desktop/linux.rs).
    #[cfg(target_os = "linux")]
    if std::env::var_os("GDK_BACKEND").is_none() {
        // Safe here: no other thread has started yet.
        unsafe { std::env::set_var("GDK_BACKEND", "x11") };
    }

    let mut builder = tauri::Builder::default();
    // Starting the app again opens the settings of the one that is running. It must be the
    // first plugin. Not in development, or `npm run app` would quit while the installed app runs.
    if !cfg!(debug_assertions) {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| show_panel(app)));
    }

    builder
        .manage(AttachStatus(Mutex::new("not attached yet".into())))
        .manage(EditMode(Mutex::new(false)))
        .manage(shortcut::EditShortcut(Mutex::new(None)))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    // Only one shortcut is ever registered.
                    if event.state() == ShortcutState::Pressed {
                        toggle_edit_mode(app);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![
            store::load_data,
            store::save_data,
            themes::list_themes,
            themes::open_themes_folder,
            shortcut::set_shortcut,
            shortcut::shortcut_works,
            autostart::autostart_enabled,
            autostart::set_autostart,
            reattach,
            attach_info,
            edit_mode,
            is_edit_mode
        ])
        .setup(|app| {
            // A wallpaper has no place in the Dock or in Cmd+Tab.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let handle = app.handle().clone();
            if attach_wallpaper(&handle).is_err() {
                attach_when_ready(handle.clone());
            }
            autostart::restore(&handle);
            store::watch(handle.clone());
            shortcut::register_saved(&handle);

            let open = MenuItem::with_id(app, "open", "설정 열기", true, None::<&str>)?;
            let edit = MenuItem::with_id(app, "edit", "바탕화면에서 메모 편집", true, None::<&str>)?;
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
