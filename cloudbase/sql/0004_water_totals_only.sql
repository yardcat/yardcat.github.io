BEGIN;

-- The shared total already lives in garden.waters.
DROP TABLE IF EXISTS garden_watering;
DROP FUNCTION IF EXISTS garden_on_water();
ALTER TABLE garden DROP COLUMN IF EXISTS last_watered_at;

COMMIT;
