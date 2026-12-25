CREATE TABLE problem_cases (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL,
 content TEXT NOT NULL CHECK(json_valid(content)), created_by TEXT NOT NULL, updated_by TEXT NOT NULL,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX problem_cases_updated ON problem_cases(updated_at);
