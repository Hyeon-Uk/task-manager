//! SQLite layer: path resolution, migrations, and connection setup.

#![allow(dead_code)]

use std::path::{Path, PathBuf};

use rusqlite::Connection;

#[derive(thiserror::Error, Debug)]
pub enum DbError {
    #[error("sqlite: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("io: {0}")]
    Io(#[from] std::io::Error),
    #[error("could not determine data directory")]
    NoDataDir,
}

pub fn db_path() -> Result<PathBuf, DbError> {
    let base = if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
        PathBuf::from(xdg)
    } else {
        dirs::data_local_dir().ok_or(DbError::NoDataDir)?
    };
    Ok(base.join("planner").join("planner.db"))
}

pub fn open_at(path: &Path) -> Result<Connection, DbError> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(path)?;
    apply_pragmas(&conn)?;
    migrate(&conn)?;
    #[cfg(unix)]
    set_owner_only_permissions(path)?;
    Ok(conn)
}

pub fn open_default() -> Result<Connection, DbError> {
    let p = db_path()?;
    open_at(&p)
}

fn apply_pragmas(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;\n\
         PRAGMA foreign_keys = ON;\n\
         PRAGMA synchronous = NORMAL;",
    )?;
    Ok(())
}

fn migrate(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS tasks (\n\
           id          INTEGER PRIMARY KEY AUTOINCREMENT,\n\
           title       TEXT    NOT NULL,\n\
           description TEXT,\n\
           priority    INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 99),\n\
           due_date    TEXT,\n\
           created_at  TEXT    NOT NULL,\n\
           updated_at  TEXT    NOT NULL,\n\
           completed   INTEGER NOT NULL DEFAULT 0\n\
         );\n\
         CREATE TABLE IF NOT EXISTS steps (\n\
           id        INTEGER PRIMARY KEY AUTOINCREMENT,\n\
           task_id   INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,\n\
           content   TEXT    NOT NULL,\n\
           order_idx INTEGER NOT NULL,\n\
           completed INTEGER NOT NULL DEFAULT 0\n\
         );\n\
         CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);\n\
         CREATE INDEX IF NOT EXISTS idx_tasks_due      ON tasks(due_date);\n\
         CREATE INDEX IF NOT EXISTS idx_steps_task     ON steps(task_id, order_idx);",
    )?;
    Ok(())
}

#[cfg(unix)]
fn set_owner_only_permissions(path: &Path) -> Result<(), DbError> {
    use std::os::unix::fs::PermissionsExt;
    let mut perms = std::fs::metadata(path)?.permissions();
    perms.set_mode(0o600);
    std::fs::set_permissions(path, perms)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;
    use tempfile::TempDir;

    fn fresh_db() -> (TempDir, Connection, PathBuf) {
        let dir = TempDir::new().expect("tempdir");
        let path = dir.path().join("planner").join("planner.db");
        let conn = open_at(&path).expect("open_at");
        (dir, conn, path)
    }

    #[test]
    fn db_path_respects_xdg_data_home() {
        std::env::set_var("XDG_DATA_HOME", "/tmp/planner-xdg-test");
        let p = db_path().expect("db_path");
        std::env::remove_var("XDG_DATA_HOME");
        assert!(
            p.starts_with("/tmp/planner-xdg-test/planner"),
            "expected XDG_DATA_HOME prefix, got {}",
            p.display()
        );
        assert_eq!(
            p.file_name().and_then(|s| s.to_str()),
            Some("planner.db")
        );
    }

    #[test]
    fn open_at_creates_required_tables() {
        let (_d, conn, _) = fresh_db();
        let names: Vec<String> = conn
            .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
            .unwrap()
            .query_map([], |r| r.get::<_, String>(0))
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert!(names.iter().any(|n| n == "tasks"), "tasks table missing");
        assert!(names.iter().any(|n| n == "steps"), "steps table missing");
    }

    #[test]
    fn migration_is_idempotent() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("planner").join("planner.db");
        let _c1 = open_at(&path).expect("first open");
        let _c2 = open_at(&path).expect("second open must not error");
    }

    #[test]
    fn priority_check_rejects_out_of_range() {
        let (_d, conn, _) = fresh_db();
        let now = "2026-04-28T00:00:00Z";
        let zero = conn.execute(
            "INSERT INTO tasks (title, priority, created_at, updated_at) VALUES (?, 0, ?, ?)",
            params!["t", now, now],
        );
        assert!(zero.is_err(), "priority=0 must be rejected");
        let hundred = conn.execute(
            "INSERT INTO tasks (title, priority, created_at, updated_at) VALUES (?, 100, ?, ?)",
            params!["t", now, now],
        );
        assert!(hundred.is_err(), "priority=100 must be rejected");
    }

    #[test]
    fn priority_check_accepts_boundary_values() {
        let (_d, conn, _) = fresh_db();
        let now = "2026-04-28T00:00:00Z";
        conn.execute(
            "INSERT INTO tasks (title, priority, created_at, updated_at) VALUES (?, 1, ?, ?)",
            params!["a", now, now],
        )
        .expect("priority=1 must be accepted");
        conn.execute(
            "INSERT INTO tasks (title, priority, created_at, updated_at) VALUES (?, 99, ?, ?)",
            params!["b", now, now],
        )
        .expect("priority=99 must be accepted");
    }

    #[test]
    fn deleting_task_cascades_to_steps() {
        let (_d, conn, _) = fresh_db();
        let now = "2026-04-28T00:00:00Z";
        conn.execute(
            "INSERT INTO tasks (title, priority, created_at, updated_at) VALUES (?, 50, ?, ?)",
            params!["t", now, now],
        )
        .unwrap();
        let task_id: i64 = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO steps (task_id, content, order_idx) VALUES (?, ?, 0)",
            params![task_id, "step-a"],
        )
        .unwrap();
        conn.execute("DELETE FROM tasks WHERE id = ?", params![task_id])
            .unwrap();
        let remaining: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM steps WHERE task_id = ?",
                params![task_id],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(remaining, 0, "FK ON DELETE CASCADE must remove orphan steps");
    }

    #[cfg(unix)]
    #[test]
    fn db_file_has_owner_only_permissions() {
        use std::os::unix::fs::PermissionsExt;
        let (_d, _, path) = fresh_db();
        let mode = std::fs::metadata(&path).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600, "db file must be 0600, got {:o}", mode);
    }
}
