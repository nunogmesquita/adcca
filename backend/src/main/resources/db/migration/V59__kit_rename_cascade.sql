-- A kit's name is its key; renaming it carries the kit's items and the activities that sell it along.
ALTER TABLE equipment_kit_items
    DROP CONSTRAINT equipment_kit_items_kit_name_fkey,
    ADD CONSTRAINT equipment_kit_items_kit_name_fkey
        FOREIGN KEY (kit_name) REFERENCES equipment_kit_groups (name) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE activities
    DROP CONSTRAINT activities_kit_name_fkey,
    ADD CONSTRAINT activities_kit_name_fkey
        FOREIGN KEY (kit_name) REFERENCES equipment_kit_groups (name) ON DELETE SET NULL ON UPDATE CASCADE;
