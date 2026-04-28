//! Repository functions over a `rusqlite::Connection`.

#![allow(dead_code)]

use chrono::{SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension, Row, ToSql};

use crate::db::DbError;
use crate::models::{CreateTaskInput, SortBy, Step, Task, UpdateStepInput, UpdateTaskInput};

#[derive(thiserror::Error, Debug)]
pub enum RepoError {
    #[error(transparent)]
    Db(#[from] DbError),
    #[error("sqlite: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("not found: {0}")]
    NotFound(String),
    #[error("invalid input: {0}")]
    InvalidInput(String),
}

fn now_iso() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

fn validate_priority(p: i32) -> Result<(), RepoError> {
    if !(1..=99).contains(&p) {
        Err(RepoError::InvalidInput(format!(
            "priority must be 1..=99, got {p}"
        )))
    } else {
        Ok(())
    }
}

fn map_task_row(row: &Row<'_>) -> rusqlite::Result<Task> {
    Ok(Task {
        id: row.get("id")?,
        title: row.get("title")?,
        description: row.get("description")?,
        priority: row.get("priority")?,
        due_date: row.get("due_date")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        completed: row.get::<_, i64>("completed")? != 0,
        steps: vec![],
    })
}

fn load_steps_for(conn: &Connection, task_id: i64) -> Result<Vec<Step>, RepoError> {
    let mut stmt = conn.prepare(
        "SELECT id, task_id, content, order_idx, completed
         FROM steps WHERE task_id = ? ORDER BY order_idx",
    )?;
    let rows = stmt.query_map(params![task_id], |r| {
        Ok(Step {
            id: r.get(0)?,
            task_id: r.get(1)?,
            content: r.get(2)?,
            order_idx: r.get(3)?,
            completed: r.get::<_, i64>(4)? != 0,
        })
    })?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(Into::into)
}

pub fn create_task(conn: &Connection, input: CreateTaskInput) -> Result<Task, RepoError> {
    if input.title.trim().is_empty() {
        return Err(RepoError::InvalidInput("title must not be empty".into()));
    }
    validate_priority(input.priority)?;
    let now = now_iso();
    conn.execute(
        "INSERT INTO tasks
            (title, description, priority, due_date, created_at, updated_at, completed)
         VALUES (?, ?, ?, ?, ?, ?, 0)",
        params![
            input.title.trim(),
            input.description,
            input.priority,
            input.due_date,
            now,
            now
        ],
    )?;
    let task_id = conn.last_insert_rowid();
    for (idx, content) in input.steps.iter().enumerate() {
        if content.trim().is_empty() {
            continue;
        }
        conn.execute(
            "INSERT INTO steps (task_id, content, order_idx, completed) VALUES (?, ?, ?, 0)",
            params![task_id, content.trim(), idx as i32],
        )?;
    }
    get_task(conn, task_id)
}

pub fn get_task(conn: &Connection, id: i64) -> Result<Task, RepoError> {
    let mut task = conn
        .query_row(
            "SELECT id, title, description, priority, due_date, created_at, updated_at, completed
             FROM tasks WHERE id = ?",
            params![id],
            map_task_row,
        )
        .optional()?
        .ok_or_else(|| RepoError::NotFound(format!("task {id}")))?;
    task.steps = load_steps_for(conn, id)?;
    Ok(task)
}

pub fn delete_task(conn: &Connection, id: i64) -> Result<(), RepoError> {
    let n = conn.execute("DELETE FROM tasks WHERE id = ?", params![id])?;
    if n == 0 {
        return Err(RepoError::NotFound(format!("task {id}")));
    }
    Ok(())
}

pub fn update_task(
    conn: &Connection,
    id: i64,
    input: UpdateTaskInput,
) -> Result<Task, RepoError> {
    if let Some(p) = input.priority {
        validate_priority(p)?;
    }
    if let Some(t) = input.title.as_deref() {
        if t.trim().is_empty() {
            return Err(RepoError::InvalidInput("title must not be empty".into()));
        }
    }
    let mut sets: Vec<&str> = Vec::new();
    let mut values: Vec<Box<dyn ToSql>> = Vec::new();
    if let Some(t) = input.title {
        sets.push("title = ?");
        values.push(Box::new(t.trim().to_string()));
    }
    if let Some(d) = input.description {
        sets.push("description = ?");
        values.push(Box::new(d));
    }
    if let Some(p) = input.priority {
        sets.push("priority = ?");
        values.push(Box::new(p));
    }
    if input.clear_due_date {
        sets.push("due_date = NULL");
    } else if let Some(dd) = input.due_date {
        sets.push("due_date = ?");
        values.push(Box::new(dd));
    }
    if let Some(c) = input.completed {
        sets.push("completed = ?");
        values.push(Box::new(c as i32));
    }
    if sets.is_empty() {
        return get_task(conn, id);
    }
    sets.push("updated_at = ?");
    values.push(Box::new(now_iso()));

    let sql = format!("UPDATE tasks SET {} WHERE id = ?", sets.join(", "));
    values.push(Box::new(id));

    let refs: Vec<&dyn ToSql> = values.iter().map(|b| b.as_ref()).collect();
    let n = conn.execute(&sql, refs.as_slice())?;
    if n == 0 {
        return Err(RepoError::NotFound(format!("task {id}")));
    }
    get_task(conn, id)
}

pub fn list_tasks(
    conn: &Connection,
    sort_by: SortBy,
    include_completed: bool,
) -> Result<Vec<Task>, RepoError> {
    let where_clause = if include_completed {
        ""
    } else {
        "WHERE completed = 0"
    };
    let order_by = match sort_by {
        SortBy::Name => "title COLLATE NOCASE ASC",
        SortBy::NameDesc => "title COLLATE NOCASE DESC",
        SortBy::CreatedAsc => "created_at ASC, id ASC",
        SortBy::CreatedDesc => "created_at DESC, id DESC",
        SortBy::Priority => "priority ASC, created_at ASC",
        SortBy::DueDate => "due_date IS NULL, due_date ASC, created_at ASC",
    };
    let sql = format!(
        "SELECT id, title, description, priority, due_date, created_at, updated_at, completed
         FROM tasks {where_clause} ORDER BY {order_by}"
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_task_row)?;
    let mut out = Vec::new();
    for r in rows {
        let mut task = r?;
        task.steps = load_steps_for(conn, task.id)?;
        out.push(task);
    }
    Ok(out)
}

pub fn toggle_task_completed(conn: &Connection, id: i64) -> Result<Task, RepoError> {
    let current: i64 = conn
        .query_row(
            "SELECT completed FROM tasks WHERE id = ?",
            params![id],
            |r| r.get(0),
        )
        .optional()?
        .ok_or_else(|| RepoError::NotFound(format!("task {id}")))?;
    let new_val = if current == 0 { 1 } else { 0 };
    conn.execute(
        "UPDATE tasks SET completed = ?, updated_at = ? WHERE id = ?",
        params![new_val, now_iso(), id],
    )?;
    get_task(conn, id)
}

pub fn add_step(conn: &Connection, task_id: i64, content: &str) -> Result<Step, RepoError> {
    if content.trim().is_empty() {
        return Err(RepoError::InvalidInput(
            "step content must not be empty".into(),
        ));
    }
    let task_exists: Option<i64> = conn
        .query_row(
            "SELECT id FROM tasks WHERE id = ?",
            params![task_id],
            |r| r.get(0),
        )
        .optional()?;
    if task_exists.is_none() {
        return Err(RepoError::NotFound(format!("task {task_id}")));
    }
    let next_idx: i32 = conn.query_row(
        "SELECT COALESCE(MAX(order_idx) + 1, 0) FROM steps WHERE task_id = ?",
        params![task_id],
        |r| r.get(0),
    )?;
    conn.execute(
        "INSERT INTO steps (task_id, content, order_idx, completed) VALUES (?, ?, ?, 0)",
        params![task_id, content.trim(), next_idx],
    )?;
    Ok(Step {
        id: conn.last_insert_rowid(),
        task_id,
        content: content.trim().to_string(),
        order_idx: next_idx,
        completed: false,
    })
}

fn get_step(conn: &Connection, id: i64) -> Result<Step, RepoError> {
    conn.query_row(
        "SELECT id, task_id, content, order_idx, completed FROM steps WHERE id = ?",
        params![id],
        |r| {
            Ok(Step {
                id: r.get(0)?,
                task_id: r.get(1)?,
                content: r.get(2)?,
                order_idx: r.get(3)?,
                completed: r.get::<_, i64>(4)? != 0,
            })
        },
    )
    .optional()?
    .ok_or_else(|| RepoError::NotFound(format!("step {id}")))
}

pub fn update_step(
    conn: &Connection,
    id: i64,
    input: UpdateStepInput,
) -> Result<Step, RepoError> {
    if let Some(c) = input.content.as_deref() {
        if c.trim().is_empty() {
            return Err(RepoError::InvalidInput(
                "step content must not be empty".into(),
            ));
        }
    }
    let mut sets: Vec<&str> = Vec::new();
    let mut values: Vec<Box<dyn ToSql>> = Vec::new();
    if let Some(c) = input.content {
        sets.push("content = ?");
        values.push(Box::new(c.trim().to_string()));
    }
    if let Some(c) = input.completed {
        sets.push("completed = ?");
        values.push(Box::new(c as i32));
    }
    if sets.is_empty() {
        return get_step(conn, id);
    }
    let sql = format!("UPDATE steps SET {} WHERE id = ?", sets.join(", "));
    values.push(Box::new(id));
    let refs: Vec<&dyn ToSql> = values.iter().map(|b| b.as_ref()).collect();
    let n = conn.execute(&sql, refs.as_slice())?;
    if n == 0 {
        return Err(RepoError::NotFound(format!("step {id}")));
    }
    get_step(conn, id)
}

pub fn delete_step(conn: &Connection, id: i64) -> Result<(), RepoError> {
    let n = conn.execute("DELETE FROM steps WHERE id = ?", params![id])?;
    if n == 0 {
        return Err(RepoError::NotFound(format!("step {id}")));
    }
    Ok(())
}

pub fn reorder_steps(
    conn: &Connection,
    task_id: i64,
    ordered_step_ids: &[i64],
) -> Result<(), RepoError> {
    for (idx, sid) in ordered_step_ids.iter().enumerate() {
        let n = conn.execute(
            "UPDATE steps SET order_idx = ? WHERE id = ? AND task_id = ?",
            params![idx as i32, sid, task_id],
        )?;
        if n == 0 {
            return Err(RepoError::NotFound(format!(
                "step {sid} in task {task_id}"
            )));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_at;
    use rusqlite::params;
    use tempfile::TempDir;

    fn fresh_conn() -> (TempDir, Connection) {
        let dir = TempDir::new().unwrap();
        let conn = open_at(&dir.path().join("planner.db")).unwrap();
        (dir, conn)
    }

    fn make_input(title: &str, priority: i32) -> CreateTaskInput {
        CreateTaskInput {
            title: title.to_string(),
            description: None,
            priority,
            due_date: None,
            steps: vec![],
        }
    }

    // ----- create_task ---------------------------------------------------

    #[test]
    fn create_task_assigns_id_and_timestamps() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("write tests", 5)).unwrap();
        assert!(t.id > 0);
        assert_eq!(t.title, "write tests");
        assert_eq!(t.priority, 5);
        assert!(!t.completed);
        assert!(t.steps.is_empty());
        assert!(!t.created_at.is_empty());
        assert_eq!(t.created_at, t.updated_at);
    }

    #[test]
    fn create_task_persists_steps_in_input_order() {
        let (_d, conn) = fresh_conn();
        let input = CreateTaskInput {
            title: "with steps".to_string(),
            description: Some("desc".into()),
            priority: 10,
            due_date: Some("2026-12-31T00:00:00Z".into()),
            steps: vec!["one".into(), "two".into(), "three".into()],
        };
        let t = create_task(&conn, input).unwrap();
        assert_eq!(t.steps.len(), 3);
        assert_eq!(t.steps[0].content, "one");
        assert_eq!(t.steps[1].content, "two");
        assert_eq!(t.steps[2].content, "three");
        assert_eq!(t.steps[0].order_idx, 0);
        assert_eq!(t.steps[1].order_idx, 1);
        assert_eq!(t.steps[2].order_idx, 2);
    }

    #[test]
    fn create_task_rejects_priority_below_one() {
        let (_d, conn) = fresh_conn();
        let err = create_task(&conn, make_input("bad", 0)).unwrap_err();
        assert!(matches!(err, RepoError::InvalidInput(_)));
    }

    #[test]
    fn create_task_rejects_priority_above_99() {
        let (_d, conn) = fresh_conn();
        let err = create_task(&conn, make_input("bad", 100)).unwrap_err();
        assert!(matches!(err, RepoError::InvalidInput(_)));
    }

    #[test]
    fn create_task_rejects_empty_title() {
        let (_d, conn) = fresh_conn();
        let err = create_task(&conn, make_input("", 5)).unwrap_err();
        assert!(matches!(err, RepoError::InvalidInput(_)));
    }

    // ----- get_task / update_task / delete_task --------------------------

    #[test]
    fn get_task_returns_task_with_steps() {
        let (_d, conn) = fresh_conn();
        let t = create_task(
            &conn,
            CreateTaskInput {
                title: "x".into(),
                description: None,
                priority: 1,
                due_date: None,
                steps: vec!["a".into(), "b".into()],
            },
        )
        .unwrap();
        let fetched = get_task(&conn, t.id).unwrap();
        assert_eq!(fetched.id, t.id);
        assert_eq!(fetched.steps.len(), 2);
    }

    #[test]
    fn get_task_unknown_id_is_not_found() {
        let (_d, conn) = fresh_conn();
        let err = get_task(&conn, 9999).unwrap_err();
        assert!(matches!(err, RepoError::NotFound(_)));
    }

    #[test]
    fn update_task_changes_only_provided_fields() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("orig", 30)).unwrap();
        let updated = update_task(
            &conn,
            t.id,
            UpdateTaskInput {
                title: Some("renamed".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(updated.title, "renamed");
        assert_eq!(updated.priority, 30);
        assert!(updated.updated_at >= t.updated_at);
    }

    #[test]
    fn update_task_with_clear_due_date_sets_null() {
        let (_d, conn) = fresh_conn();
        let t = create_task(
            &conn,
            CreateTaskInput {
                title: "with due".into(),
                description: None,
                priority: 5,
                due_date: Some("2026-12-31T00:00:00Z".into()),
                steps: vec![],
            },
        )
        .unwrap();
        assert!(t.due_date.is_some());
        let cleared = update_task(
            &conn,
            t.id,
            UpdateTaskInput {
                clear_due_date: true,
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(cleared.due_date, None);
    }

    #[test]
    fn update_task_rejects_invalid_priority() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        let err = update_task(
            &conn,
            t.id,
            UpdateTaskInput {
                priority: Some(0),
                ..Default::default()
            },
        )
        .unwrap_err();
        assert!(matches!(err, RepoError::InvalidInput(_)));
    }

    #[test]
    fn delete_task_cascades_steps() {
        let (_d, conn) = fresh_conn();
        let t = create_task(
            &conn,
            CreateTaskInput {
                title: "x".into(),
                description: None,
                priority: 1,
                due_date: None,
                steps: vec!["a".into(), "b".into()],
            },
        )
        .unwrap();
        delete_task(&conn, t.id).unwrap();
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM steps WHERE task_id = ?",
                params![t.id],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(count, 0);
    }

    // ----- list_tasks (sort) ---------------------------------------------

    fn seed_three(conn: &Connection) -> (i64, i64, i64) {
        let a = create_task(
            conn,
            CreateTaskInput {
                title: "Beta".into(),
                description: None,
                priority: 50,
                due_date: Some("2026-06-01T00:00:00Z".into()),
                steps: vec![],
            },
        )
        .unwrap()
        .id;
        std::thread::sleep(std::time::Duration::from_millis(10));
        let b = create_task(
            conn,
            CreateTaskInput {
                title: "Alpha".into(),
                description: None,
                priority: 10,
                due_date: None,
                steps: vec![],
            },
        )
        .unwrap()
        .id;
        std::thread::sleep(std::time::Duration::from_millis(10));
        let c = create_task(
            conn,
            CreateTaskInput {
                title: "Charlie".into(),
                description: None,
                priority: 90,
                due_date: Some("2026-05-01T00:00:00Z".into()),
                steps: vec![],
            },
        )
        .unwrap()
        .id;
        (a, b, c)
    }

    #[test]
    fn list_tasks_sort_by_priority_lowest_first() {
        let (_d, conn) = fresh_conn();
        let (a, b, c) = seed_three(&conn);
        let titles: Vec<i64> = list_tasks(&conn, SortBy::Priority, true)
            .unwrap()
            .into_iter()
            .map(|t| t.id)
            .collect();
        assert_eq!(titles, vec![b, a, c], "priority 10 < 50 < 90");
    }

    #[test]
    fn list_tasks_sort_by_name_alphabetical() {
        let (_d, conn) = fresh_conn();
        let (a, b, c) = seed_three(&conn);
        let ids: Vec<i64> = list_tasks(&conn, SortBy::Name, true)
            .unwrap()
            .into_iter()
            .map(|t| t.id)
            .collect();
        assert_eq!(ids, vec![b, a, c], "Alpha < Beta < Charlie");
    }

    #[test]
    fn list_tasks_sort_by_created_asc_oldest_first() {
        let (_d, conn) = fresh_conn();
        let (a, b, c) = seed_three(&conn);
        let ids: Vec<i64> = list_tasks(&conn, SortBy::CreatedAsc, true)
            .unwrap()
            .into_iter()
            .map(|t| t.id)
            .collect();
        assert_eq!(ids, vec![a, b, c]);
    }

    #[test]
    fn list_tasks_sort_by_due_date_nulls_last() {
        let (_d, conn) = fresh_conn();
        let (a, b, c) = seed_three(&conn);
        let ids: Vec<i64> = list_tasks(&conn, SortBy::DueDate, true)
            .unwrap()
            .into_iter()
            .map(|t| t.id)
            .collect();
        // c due 2026-05-01, a due 2026-06-01, b NULL last
        assert_eq!(ids, vec![c, a, b]);
    }

    #[test]
    fn list_tasks_can_exclude_completed() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("done", 5)).unwrap();
        toggle_task_completed(&conn, t.id).unwrap();
        let active = list_tasks(&conn, SortBy::Priority, false).unwrap();
        assert!(active.iter().all(|x| !x.completed));
        assert_eq!(active.len(), 0);
        let all = list_tasks(&conn, SortBy::Priority, true).unwrap();
        assert_eq!(all.len(), 1);
    }

    // ----- toggle --------------------------------------------------------

    #[test]
    fn toggle_task_completed_flips_state() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        assert!(!t.completed);
        let after1 = toggle_task_completed(&conn, t.id).unwrap();
        assert!(after1.completed);
        let after2 = toggle_task_completed(&conn, t.id).unwrap();
        assert!(!after2.completed);
    }

    // ----- steps ---------------------------------------------------------

    #[test]
    fn add_step_assigns_next_order_idx() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        let s1 = add_step(&conn, t.id, "first").unwrap();
        let s2 = add_step(&conn, t.id, "second").unwrap();
        assert_eq!(s1.order_idx, 0);
        assert_eq!(s2.order_idx, 1);
    }

    #[test]
    fn update_step_partial_fields() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        let s = add_step(&conn, t.id, "todo").unwrap();
        let updated = update_step(
            &conn,
            s.id,
            UpdateStepInput {
                completed: Some(true),
                ..Default::default()
            },
        )
        .unwrap();
        assert!(updated.completed);
        assert_eq!(updated.content, "todo");
        let renamed = update_step(
            &conn,
            s.id,
            UpdateStepInput {
                content: Some("done thing".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(renamed.content, "done thing");
        assert!(renamed.completed); // preserved
    }

    #[test]
    fn delete_step_removes_only_target_step() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        let s1 = add_step(&conn, t.id, "a").unwrap();
        let s2 = add_step(&conn, t.id, "b").unwrap();
        delete_step(&conn, s1.id).unwrap();
        let fetched = get_task(&conn, t.id).unwrap();
        assert_eq!(fetched.steps.len(), 1);
        assert_eq!(fetched.steps[0].id, s2.id);
    }

    #[test]
    fn reorder_steps_updates_order_idx_in_given_order() {
        let (_d, conn) = fresh_conn();
        let t = create_task(&conn, make_input("x", 5)).unwrap();
        let s1 = add_step(&conn, t.id, "a").unwrap();
        let s2 = add_step(&conn, t.id, "b").unwrap();
        let s3 = add_step(&conn, t.id, "c").unwrap();
        reorder_steps(&conn, t.id, &[s3.id, s1.id, s2.id]).unwrap();
        let fetched = get_task(&conn, t.id).unwrap();
        let ids: Vec<i64> = fetched.steps.iter().map(|s| s.id).collect();
        assert_eq!(ids, vec![s3.id, s1.id, s2.id]);
    }
}
