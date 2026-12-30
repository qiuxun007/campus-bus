/** 数据库表结构（SQLite） */
export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admins (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drivers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_no   TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  license_no    TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active',
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS buses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  plate_no   TEXT NOT NULL UNIQUE,
  model      TEXT NOT NULL,
  seats      INTEGER NOT NULL,
  qr_code    TEXT NOT NULL UNIQUE,
  status     TEXT NOT NULL DEFAULT 'idle',
  remark     TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routes (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  name                TEXT NOT NULL UNIQUE,
  description         TEXT,
  waypoints           TEXT NOT NULL,
  deviation_threshold INTEGER NOT NULL DEFAULT 120,
  color               TEXT NOT NULL DEFAULT '#2563eb',
  created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no          TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL,
  direction        TEXT NOT NULL DEFAULT '去程',
  bus_id           INTEGER NOT NULL REFERENCES buses(id),
  driver_id        INTEGER REFERENCES drivers(id),
  route_id         INTEGER NOT NULL REFERENCES routes(id),
  start_time       TEXT NOT NULL,
  end_time         TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending',
  signature        TEXT,
  sign_time        TEXT,
  assigned_at      TEXT,
  verified_at      TEXT,
  started_at       TEXT,
  finished_at      TEXT,
  deviation_count  INTEGER NOT NULL DEFAULT 0,
  remark           TEXT,
  created_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS track_points (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id     INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  lng         REAL NOT NULL,
  lat         REAL NOT NULL,
  speed       REAL NOT NULL DEFAULT 0,
  accuracy    REAL NOT NULL DEFAULT 10,
  deviation   INTEGER NOT NULL DEFAULT 0,
  distance    REAL NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_track_task_time ON track_points(task_id, recorded_at);

CREATE TABLE IF NOT EXISTS alarms (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  level      TEXT NOT NULL DEFAULT 'warning',
  message    TEXT NOT NULL,
  lng        REAL NOT NULL,
  lat        REAL NOT NULL,
  distance   REAL NOT NULL DEFAULT 0,
  handled    INTEGER NOT NULL DEFAULT 0,
  handled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_alarm_task ON alarms(task_id);

CREATE TABLE IF NOT EXISTS agent_logs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  role       TEXT NOT NULL,
  user_id    INTEGER NOT NULL,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  tool_trace TEXT,
  mode       TEXT NOT NULL DEFAULT 'llm',
  created_at TEXT NOT NULL
);
`;
