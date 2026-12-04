CREATE TABLE IF NOT EXISTS garden_treasure (
    owner TEXT PRIMARY KEY,
    revision INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL CHECK (json_valid(state))
);
