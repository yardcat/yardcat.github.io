ALTER TABLE garden ADD COLUMN last_watered_at INTEGER;
ALTER TABLE garden_chimes ADD COLUMN owner_key TEXT;
ALTER TABLE garden_chimes ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;

CREATE TABLE garden_chime_archive (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    shape TEXT,
    archived_at INTEGER NOT NULL
);
CREATE INDEX garden_chime_archive_recent ON garden_chime_archive (archived_at DESC);

DROP TRIGGER garden_water_count;
CREATE TRIGGER garden_water_count AFTER INSERT ON garden_watering BEGIN
    UPDATE garden SET waters = waters + 1, revision = revision + 1,
        last_watered_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) WHERE id = 1;
END;

DROP TRIGGER garden_chime_edited;
CREATE TRIGGER garden_chime_edited AFTER UPDATE OF text, shape ON garden_chimes
WHEN OLD.text IS NOT NEW.text OR OLD.shape IS NOT NEW.shape BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER garden_chime_removed AFTER DELETE ON garden_chimes BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
END;
