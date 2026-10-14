-- Equipment images are S3 documents (image_document_id) since V19 and its startup backfill.
ALTER TABLE equipment_items DROP COLUMN image_url;
