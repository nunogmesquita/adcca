-- Equipment images become documents like news images; image_url stays until the seed backfill has run.
-- SET NULL because uploading a replacement image deletes the previous document for the slot.
ALTER TABLE equipment_items
    ADD COLUMN image_document_id UUID REFERENCES documents(id) ON DELETE SET NULL;
