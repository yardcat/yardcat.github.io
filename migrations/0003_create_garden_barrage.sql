CREATE TABLE garden_barrage (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 32),
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

CREATE INDEX garden_barrage_created ON garden_barrage (created_at);
