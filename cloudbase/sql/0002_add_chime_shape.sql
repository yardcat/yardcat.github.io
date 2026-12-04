-- 风铃样式：用户挑的造型键（见 tree/chime-art.js 的 SHAPES）。
-- NULL 表示没挑过，前端按 id 散列自己决定，老数据不受影响。
ALTER TABLE garden_chimes ADD COLUMN IF NOT EXISTS shape TEXT;

-- 只换样式也算一次改动，否则别的访客要刷新才能看到。
DROP TRIGGER IF EXISTS garden_chime_edited ON garden_chimes;
CREATE TRIGGER garden_chime_edited
    AFTER UPDATE OF text, shape ON garden_chimes
    FOR EACH ROW WHEN (OLD.text IS DISTINCT FROM NEW.text OR OLD.shape IS DISTINCT FROM NEW.shape)
    EXECUTE FUNCTION garden_on_chime();
