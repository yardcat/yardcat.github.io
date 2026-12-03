-- CloudBase PostgreSQL 版 schema（对应 migrations/0001~0003 的 sqlite 版本）
-- 在云开发控制台「SQL 型数据库 → SQL 编辑器」里整段执行一次即可。

CREATE TABLE IF NOT EXISTS comments (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
    content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS garden (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    planted_at BIGINT NOT NULL,
    waters INTEGER NOT NULL DEFAULT 0,
    revision INTEGER NOT NULL DEFAULT 0
);

INSERT INTO garden (id, planted_at)
VALUES (1, (EXTRACT(EPOCH FROM now()) * 1000)::bigint)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS garden_watering (
    id UUID PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS garden_chimes (
    id UUID PRIMARY KEY,
    slot SMALLINT NOT NULL UNIQUE CHECK (slot BETWEEN 0 AND 5),
    text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 6)
);

CREATE TABLE IF NOT EXISTS garden_barrage (
    id UUID PRIMARY KEY,
    text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 32),
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);

CREATE INDEX IF NOT EXISTS garden_barrage_created ON garden_barrage (created_at);

CREATE OR REPLACE FUNCTION garden_on_water() RETURNS TRIGGER AS $$
BEGIN
    UPDATE garden SET waters = waters + 1, revision = revision + 1 WHERE id = 1;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION garden_on_chime() RETURNS TRIGGER AS $$
BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS garden_water_count ON garden_watering;
CREATE TRIGGER garden_water_count
    AFTER INSERT ON garden_watering
    FOR EACH ROW EXECUTE FUNCTION garden_on_water();

DROP TRIGGER IF EXISTS garden_chime_added ON garden_chimes;
CREATE TRIGGER garden_chime_added
    AFTER INSERT ON garden_chimes
    FOR EACH ROW EXECUTE FUNCTION garden_on_chime();

DROP TRIGGER IF EXISTS garden_chime_edited ON garden_chimes;
CREATE TRIGGER garden_chime_edited
    AFTER UPDATE OF text ON garden_chimes
    FOR EACH ROW WHEN (OLD.text IS DISTINCT FROM NEW.text)
    EXECUTE FUNCTION garden_on_chime();
