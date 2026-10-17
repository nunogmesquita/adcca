-- The club's library of training exercises. Anyone can overwrite one; every overwrite is kept as a version.
CREATE TABLE exercises (
    id                  UUID PRIMARY KEY,
    name                VARCHAR(160) NOT NULL,
    part                VARCHAR(10)  NOT NULL CHECK (part IN ('INITIAL', 'MAIN', 'FINAL')),
    form                VARCHAR(160),
    space               VARCHAR(160),
    players             INTEGER CHECK (players BETWEEN 0 AND 40),
    constraints_text    TEXT,
    objectives          TEXT,
    description         TEXT,
    duration_minutes    INTEGER CHECK (duration_minutes BETWEEN 0 AND 300),
    repetitions         INTEGER CHECK (repetitions BETWEEN 1 AND 99),
    rest_seconds        INTEGER CHECK (rest_seconds BETWEEN 0 AND 3600),
    diagram_document_id UUID,
    current_version     INTEGER      NOT NULL DEFAULT 1,
    created_by          UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by          UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL,
    updated_at          TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_exercises_part ON exercises (part);

CREATE TABLE exercise_versions (
    id          UUID PRIMARY KEY,
    exercise_id UUID        NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    version_no  INTEGER     NOT NULL,
    content     JSONB       NOT NULL,
    author_id   UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL,
    UNIQUE (exercise_id, version_no)
);

-- An exercise diagram is never replaced in place: older versions and training plans keep pointing at theirs.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot
    ON documents (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type <> 'EXERCISE_DIAGRAM';
