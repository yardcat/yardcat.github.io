CREATE TABLE garden (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    planted_at INTEGER NOT NULL,
    waters INTEGER NOT NULL DEFAULT 0,
    revision INTEGER NOT NULL DEFAULT 0
);

INSERT INTO garden (id, planted_at) VALUES (1, unixepoch() * 1000);

CREATE TABLE garden_watering (
    id TEXT PRIMARY KEY
);

CREATE TABLE garden_chimes (
    id TEXT PRIMARY KEY,
    slot INTEGER NOT NULL UNIQUE CHECK (slot BETWEEN 0 AND 5),
    text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 6)
);

CREATE TRIGGER garden_water_count AFTER INSERT ON garden_watering BEGIN
    UPDATE garden SET waters = waters + 1, revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER garden_chime_added AFTER INSERT ON garden_chimes BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER garden_chime_edited AFTER UPDATE OF text ON garden_chimes
WHEN OLD.text <> NEW.text BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
END;
