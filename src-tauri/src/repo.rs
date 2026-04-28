//! Repository functions over a `rusqlite::Connection`.
//!
//! Test-first stub. Every function is `unimplemented!()` so the accompanying
//! unit tests fail (RED phase of TDD). Real implementation lands in the next
//! commit (GREEN phase).

#![allow(dead_code)]

use rusqlite::Connection;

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

pub fn create_task(_conn: &Connection, _input: CreateTaskInput) -> Result<Task, RepoError> {
    unimplemented!("create_task: GREEN phase")
}

pub fn update_task(
    _conn: &Connection,
    _id: i64,
    _input: UpdateTaskInput,
) -> Result<Task, RepoError> {
    unimplemented!("update_task: GREEN phase")
}

pub fn delete_task(_conn: &Connection, _id: i64) -> Result<(), RepoError> {
    unimplemented!("delete_task: GREEN phase")
}

pub fn get_task(_conn: &Connection, _id: i64) -> Result<Task, RepoError> {
    unimplemented!("get_task: GREEN phase")
}

pub fn list_tasks(
    _conn: &Connection,
    _sort_by: SortBy,
    _include_completed: bool,
) -> Result<Vec<Task>, RepoError> {
    unimplemented!("list_tasks: GREEN phase")
}

pub fn toggle_task_completed(_conn: &Connection, _id: i64) -> Result<Task, RepoError> {
    unimplemented!("toggle_task_completed: GREEN phase")
}

pub fn add_step(_conn: &Connection, _task_id: i64, _content: &str) -> Result<Step, RepoError> {
    unimplemented!("add_step: GREEN phase")
}

pub fn update_step(
    _conn: &Connection,
    _id: i64,
    _input: UpdateStepInput,
) -> Result<Step, RepoError> {
    unimplemented!("update_step: GREEN phase")
}

pub fn delete_step(_conn: &Connection, _id: i64) -> Result<(), RepoError> {
    unimplemented!("delete_step: GREEN phase")
}

pub fn reorder_steps(
    _conn: &Connection,
    _task_id: i64,
    _ordered_step_ids: &[i64],
) -> Result<(), RepoError> {
    unimplemented!("reorder_steps: GREEN phase")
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
