PRAGMA foreign_keys = ON;
CREATE TABLE records (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', locality TEXT NOT NULL DEFAULT '',
 visit_date TEXT NOT NULL DEFAULT '', researcher TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, write_token TEXT NOT NULL, created_by TEXT NOT NULL, updated_by TEXT NOT NULL
);
CREATE INDEX records_category ON records(category);
CREATE INDEX records_locality ON records(locality);
CREATE INDEX records_researcher ON records(researcher);
CREATE INDEX records_updated ON records(updated_at);
CREATE TABLE points (
 id TEXT PRIMARY KEY, record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
 kind TEXT NOT NULL, source TEXT NOT NULL, text TEXT NOT NULL, tags TEXT NOT NULL CHECK(json_valid(tags)), position INTEGER NOT NULL
);
CREATE INDEX points_record ON points(record_id,position);
CREATE INDEX points_kind ON points(kind);
CREATE TABLE ideas (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 researcher TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, updated_by TEXT NOT NULL
);
CREATE INDEX ideas_updated ON ideas(updated_at);
CREATE TABLE sessions (hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires);
CREATE TABLE login_limits (bucket TEXT PRIMARY KEY, window INTEGER NOT NULL, count INTEGER NOT NULL);
