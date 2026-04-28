//! Tauri command wrappers around `repo` functions.
//!
//! Each command acquires the shared SQLite connection from `AppState`,
//! delegates to the repository, and surfaces errors as `String` (Tauri's
//! command error type must be `Serialize`).

use std::sync::Mutex;

use rusqlite::Connection;
use tauri::State;

use crate::models::{CreateTaskInput, SortBy, Step, Task, UpdateStepInput, UpdateTaskInput};
use crate::repo;

pub struct AppState {
    pub db: Mutex<Connection>,
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn create_task(state: State<'_, AppState>, input: CreateTaskInput) -> Result<Task, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::create_task(&conn, input).map_err(err)
}

#[tauri::command]
pub fn get_task(state: State<'_, AppState>, id: i64) -> Result<Task, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::get_task(&conn, id).map_err(err)
}

#[tauri::command]
pub fn update_task(
    state: State<'_, AppState>,
    id: i64,
    input: UpdateTaskInput,
) -> Result<Task, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::update_task(&conn, id, input).map_err(err)
}

#[tauri::command]
pub fn delete_task(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(err)?;
    repo::delete_task(&conn, id).map_err(err)
}

#[tauri::command]
pub fn list_tasks(
    state: State<'_, AppState>,
    sort_by: SortBy,
    include_completed: bool,
) -> Result<Vec<Task>, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::list_tasks(&conn, sort_by, include_completed).map_err(err)
}

#[tauri::command]
pub fn toggle_task_completed(state: State<'_, AppState>, id: i64) -> Result<Task, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::toggle_task_completed(&conn, id).map_err(err)
}

#[tauri::command]
pub fn add_step(
    state: State<'_, AppState>,
    task_id: i64,
    content: String,
) -> Result<Step, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::add_step(&conn, task_id, &content).map_err(err)
}

#[tauri::command]
pub fn update_step(
    state: State<'_, AppState>,
    id: i64,
    input: UpdateStepInput,
) -> Result<Step, String> {
    let conn = state.db.lock().map_err(err)?;
    repo::update_step(&conn, id, input).map_err(err)
}

#[tauri::command]
pub fn delete_step(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(err)?;
    repo::delete_step(&conn, id).map_err(err)
}

#[tauri::command]
pub fn reorder_steps(
    state: State<'_, AppState>,
    task_id: i64,
    ordered_step_ids: Vec<i64>,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(err)?;
    repo::reorder_steps(&conn, task_id, &ordered_step_ids).map_err(err)
}
