-- A kit is no longer tied to a sport: it holds any items (an item can sit in several kits) and an
-- activity names the kit its athletes buy.
CREATE TABLE equipment_kit_items (
    kit_name VARCHAR(100) NOT NULL REFERENCES equipment_kit_groups (name) ON DELETE CASCADE,
    item_id  UUID         NOT NULL REFERENCES equipment_items (id),
    PRIMARY KEY (kit_name, item_id)
);

INSERT INTO equipment_kit_items (kit_name, item_id)
SELECT i.kit_group, i.id
FROM equipment_items i
WHERE i.kit_group IN (SELECT name FROM equipment_kit_groups);

ALTER TABLE activities
    ADD COLUMN kit_name VARCHAR(100) REFERENCES equipment_kit_groups (name) ON DELETE SET NULL;

-- Each activity of the active season gets the kit of its sport; a sport with several kits stays null.
-- A kit's sport is its own, or the one its items carry.
WITH kit_sports AS (
    SELECT g.name AS kit_name,
           COALESCE(g.sport, (SELECT MIN(i.sport) FROM equipment_items i WHERE i.kit_group = g.name)) AS sport
    FROM equipment_kit_groups g
),
sole_kit AS (
    SELECT sport, MIN(kit_name) AS kit_name
    FROM kit_sports
    WHERE sport IS NOT NULL
    GROUP BY sport
    HAVING COUNT(*) = 1
)
UPDATE activities a
SET kit_name = s.kit_name
FROM sole_kit s
WHERE a.sport = s.sport
  AND a.season = (SELECT name FROM seasons WHERE is_active LIMIT 1);

ALTER TABLE equipment_items DROP COLUMN kit_group;
ALTER TABLE equipment_items DROP COLUMN is_kit_item;
ALTER TABLE equipment_kit_groups DROP COLUMN sport;
