-- The shared total already lives in garden.waters.
DROP TABLE garden_watering;
ALTER TABLE garden DROP COLUMN last_watered_at;
