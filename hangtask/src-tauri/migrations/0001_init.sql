CREATE TABLE IF NOT EXISTS categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    color       TEXT    NOT NULL DEFAULT '#6366f1',
    card_style  TEXT    NOT NULL DEFAULT 'glass',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS team_members (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    role        TEXT    NOT NULL DEFAULT '',
    avatar      TEXT,
    color       TEXT    NOT NULL DEFAULT '#0ea5e9',
    status      TEXT    NOT NULL DEFAULT 'available',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tasks (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    title           TEXT    NOT NULL,
    description     TEXT    NOT NULL DEFAULT '',
    category_id     INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    status          TEXT    NOT NULL DEFAULT 'not_started',
    priority        TEXT    NOT NULL DEFAULT 'medium',
    start_date      TEXT,
    deadline        TEXT,
    completed_at    TEXT,
    progress        INTEGER NOT NULL DEFAULT 0,
    icon_type       TEXT    NOT NULL DEFAULT 'letter',
    icon_value      TEXT,
    color           TEXT,
    show_on_desktop INTEGER NOT NULL DEFAULT 1,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

CREATE TABLE IF NOT EXISTS subtasks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id      INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    title        TEXT    NOT NULL,
    status       TEXT    NOT NULL DEFAULT 'not_started',
    progress     INTEGER NOT NULL DEFAULT 0,
    deadline     TEXT,
    assignee_id  INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);

CREATE TABLE IF NOT EXISTS task_assignments (
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    member_id  INTEGER NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
    role       TEXT    NOT NULL DEFAULT '',
    PRIMARY KEY (task_id, member_id)
);

CREATE TABLE IF NOT EXISTS linked_folders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    path       TEXT    NOT NULL,
    label      TEXT    NOT NULL DEFAULT '',
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_folders_task ON linked_folders(task_id);

CREATE TABLE IF NOT EXISTS linked_documents (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    path       TEXT    NOT NULL,
    label      TEXT    NOT NULL DEFAULT '',
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_task ON linked_documents(task_id);

CREATE TABLE IF NOT EXISTS application_settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
