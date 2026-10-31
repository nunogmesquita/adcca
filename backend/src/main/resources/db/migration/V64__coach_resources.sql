-- Documentação: manuals, studies and videos the coaches share to prepare the season. An entry is a
-- link or an uploaded PDF, never both. Entries without an author are the club's own.
CREATE TABLE coach_resources (
    id          UUID PRIMARY KEY,
    title       VARCHAR(200) NOT NULL,
    category    VARCHAR(20)  NOT NULL
        CHECK (category IN ('TRAINING', 'GOALKEEPER', 'PHYSICAL', 'HEALTH', 'REGULATIONS')),
    kind        VARCHAR(10)  NOT NULL CHECK (kind IN ('LINK', 'VIDEO', 'PDF')),
    source      VARCHAR(160),
    url         VARCHAR(2000),
    document_id UUID UNIQUE REFERENCES documents (id),
    author_id   UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL,
    CHECK (CASE kind WHEN 'PDF' THEN document_id IS NOT NULL AND url IS NULL
                     ELSE url IS NOT NULL AND document_id IS NULL END)
);

-- A coach can share many PDFs, so they do not take the one slot other document types have.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot
    ON documents (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type NOT IN ('EXERCISE_DIAGRAM', 'COACH_RESOURCE');
