// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // One exe, two programs: AI clients start it with --mcp, and then no window is ever built.
    if std::env::args_os().any(|arg| arg == "--mcp") {
        memento_layer_lib::run_mcp()
    } else {
        memento_layer_lib::run()
    }
}
