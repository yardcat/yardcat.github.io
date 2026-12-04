-- 风铃样式：用户挑的造型键（见 tree/chime-art.js 的 SHAPES）。
-- NULL 表示没挑过，前端按 id 散列自己决定，老数据不受影响。
ALTER TABLE garden_chimes ADD COLUMN shape TEXT;

-- 只换样式也算一次改动，否则别的访客要刷新才能看到。
DROP TRIGGER IF EXISTS garden_chime_edited;
CREATE TRIGGER garden_chime_edited AFTER UPDATE OF text, shape ON garden_chimes
WHEN OLD.text <> NEW.text OR OLD.shape IS NOT NEW.shape BEGIN
    UPDATE garden SET revision = revision + 1 WHERE id = 1;
END;
