-- An optional invoice file (fatura, credit note, supplier bill) on a financial entry or a parent
-- invoice, up to five each. Like the other document references there is no foreign key: the service
-- removes the files with their entry. Several files share one slot, so the one-per-slot index leaves
-- them out.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot
    ON documents (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type NOT IN ('EXERCISE_DIAGRAM', 'COACH_RESOURCE', 'MEDICAL_CLEARANCE', 'INVOICE_DOCUMENT');
