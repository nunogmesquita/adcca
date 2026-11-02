-- The structured injury record and where the player is on the way back. Old injuries keep their free
-- text and start at stage 0.
ALTER TABLE athlete_injuries
    ADD COLUMN body_part        VARCHAR(12),
    ADD COLUMN kind             VARCHAR(12),
    ADD COLUMN mechanism        VARCHAR(12),
    ADD COLUMN action           VARCHAR(12),
    ADD COLUMN occurred_in      VARCHAR(10),
    ADD COLUMN match_minute     SMALLINT CHECK (match_minute BETWEEN 0 AND 80),
    ADD COLUMN diagnosed_by     VARCHAR(8),
    ADD COLUMN parent_notified  BOOLEAN  NOT NULL DEFAULT FALSE,
    ADD COLUMN stage            SMALLINT NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 7),
    ADD COLUMN modifications    JSONB    NOT NULL DEFAULT '[]',
    ADD COLUMN minute_cap       SMALLINT CHECK (minute_cap BETWEEN 1 AND 120),
    ADD COLUMN gate_tests       JSONB    NOT NULL DEFAULT '[]',
    ADD COLUMN clearance_name   VARCHAR(120),
    ADD COLUMN clearance_role   VARCHAR(12),
    ADD COLUMN clearance_date   DATE,
    -- No foreign key, like the other document references: the file goes with the injury.
    ADD COLUMN clearance_document_id UUID;

CREATE TABLE injury_stage_changes (
    id         UUID PRIMARY KEY,
    injury_id  UUID        NOT NULL REFERENCES athlete_injuries (id) ON DELETE CASCADE,
    stage      SMALLINT    NOT NULL CHECK (stage BETWEEN 0 AND 7),
    changed_on DATE        NOT NULL,
    changed_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_injury_stage_changes ON injury_stage_changes (injury_id, changed_on);

-- A new clearance replaces the old one only once it is saved, so both exist for a moment.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot
    ON documents (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type NOT IN ('EXERCISE_DIAGRAM', 'COACH_RESOURCE', 'MEDICAL_CLEARANCE');
