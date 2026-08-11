-- Add soft-delete support for equipment items
ALTER TABLE equipment_items ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

-- Add sport column to kit groups for explicit sport association
ALTER TABLE equipment_kit_groups ADD COLUMN sport VARCHAR(50);

-- Backfill: current kit group names match sport names
UPDATE equipment_kit_groups SET sport = name;
