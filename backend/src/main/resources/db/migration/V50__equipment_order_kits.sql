-- A complete kit is charged at its kit-group price, not the sum of its items. The price charged is
-- stored on the order so admin views, emails and the bill all show what the parent saw.
ALTER TABLE equipment_orders ADD COLUMN kits JSONB NOT NULL DEFAULT '[]'::jsonb;
