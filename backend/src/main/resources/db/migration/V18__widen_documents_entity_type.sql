-- EntityType.EQUIPMENT_ITEM is 14 characters; VARCHAR(10) rejected every equipment image upload.
ALTER TABLE documents ALTER COLUMN entity_type TYPE VARCHAR(20);
