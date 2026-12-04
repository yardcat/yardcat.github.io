BEGIN;

ALTER TABLE garden ADD COLUMN IF NOT EXISTS last_watered_at BIGINT;
ALTER TABLE garden_chimes ADD COLUMN IF NOT EXISTS owner_key UUID;
ALTER TABLE garden_chimes ADD COLUMN IF NOT EXISTS created_at BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS garden_chime_archive (
    id UUID PRIMARY KEY,
    text TEXT NOT NULL,
    shape TEXT,
    archived_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS garden_chime_archive_recent ON garden_chime_archive (archived_at DESC);

CREATE OR REPLACE FUNCTION garden_lock_chimes() RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(803168031);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS garden_chime_lock ON garden_chimes;
CREATE TRIGGER garden_chime_lock BEFORE INSERT OR UPDATE OR DELETE ON garden_chimes
    FOR EACH STATEMENT EXECUTE FUNCTION garden_lock_chimes();

CREATE OR REPLACE FUNCTION garden_on_water() RETURNS TRIGGER AS $$
BEGIN
    UPDATE garden SET waters = waters + 1, revision = revision + 1,
        last_watered_at = (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint WHERE id = 1;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION garden_place_chime() RETURNS TRIGGER AS $$
DECLARE
    oldest garden_chimes%ROWTYPE;
    free_slot SMALLINT;
BEGIN
    IF NEW.owner_key IS NULL THEN
        RETURN NEW;
    END IF;

    IF EXISTS (SELECT 1 FROM garden_chimes WHERE id = NEW.id)
        OR EXISTS (SELECT 1 FROM garden_chime_archive WHERE id = NEW.id) THEN
        RETURN NULL;
    END IF;

    SELECT candidate INTO free_slot
      FROM generate_series(0, 5) AS slots(candidate)
     WHERE NOT EXISTS (SELECT 1 FROM garden_chimes WHERE slot = candidate)
     ORDER BY candidate LIMIT 1;
    IF free_slot IS NULL THEN
        SELECT * INTO oldest FROM garden_chimes ORDER BY created_at, slot LIMIT 1 FOR UPDATE;
        IF oldest.id IS NOT NULL THEN
            INSERT INTO garden_chime_archive (id, text, shape, archived_at)
            VALUES (oldest.id, oldest.text, oldest.shape, NEW.created_at);
            DELETE FROM garden_chimes WHERE id = oldest.id;
            free_slot := oldest.slot;
        ELSE
            free_slot := 0;
        END IF;
    END IF;
    NEW.slot := free_slot;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS garden_chime_placement ON garden_chimes;
CREATE TRIGGER garden_chime_placement BEFORE INSERT ON garden_chimes
    FOR EACH ROW EXECUTE FUNCTION garden_place_chime();

DROP TRIGGER IF EXISTS garden_chime_edited ON garden_chimes;
CREATE TRIGGER garden_chime_edited AFTER UPDATE OF text, shape ON garden_chimes
    FOR EACH ROW WHEN (OLD.text IS DISTINCT FROM NEW.text OR OLD.shape IS DISTINCT FROM NEW.shape)
    EXECUTE FUNCTION garden_on_chime();

DROP TRIGGER IF EXISTS garden_chime_removed ON garden_chimes;
CREATE TRIGGER garden_chime_removed AFTER DELETE ON garden_chimes
    FOR EACH ROW EXECUTE FUNCTION garden_on_chime();

COMMIT;
