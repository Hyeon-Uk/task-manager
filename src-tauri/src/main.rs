#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod models;
mod repo;

use std::sync::Mutex;

use commands::AppState;

fn main() {
    let conn = db::open_default().expect("failed to open planner database");

    tauri::Builder::default()
        .manage(AppState {
            db: Mutex::new(conn),
        })
        .invoke_handler(tauri::generate_handler![
            commands::create_task,
            commands::get_task,
            commands::update_task,
            commands::delete_task,
            commands::list_tasks,
            commands::toggle_task_completed,
            commands::add_step,
            commands::update_step,
            commands::delete_step,
            commands::reorder_steps,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
