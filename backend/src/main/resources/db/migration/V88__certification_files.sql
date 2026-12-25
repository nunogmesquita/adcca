-- The files frozen for the certification. A new one replaces the old only once it has arrived, so for a
-- moment a team or season holds both.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot ON documents USING btree (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type NOT IN (
          'EXERCISE_DIAGRAM', 'COACH_RESOURCE', 'MEDICAL_CLEARANCE', 'INVOICE_DOCUMENT', 'GALLERY_MEDIA', 'GALLERY_THUMB',
          'CERT_DOSSIER', 'CERT_INJURIES', 'CERT_WEEK_MAP', 'CERT_WEEK_MAP_DONE'
      );
