-- Height and weight to the millimetre and the 100 g: a %PAH reads small changes.
ALTER TABLE athlete_measurements ALTER COLUMN value TYPE NUMERIC(5, 1);

-- The guardian's separate answer about recording the parents' heights: it is data about the parents.
ALTER TABLE enrollment_submissions
    ADD COLUMN consent_parent_heights         BOOLEAN,
    ADD COLUMN consent_parent_heights_at      TIMESTAMPTZ,
    ADD COLUMN consent_parent_heights_by      VARCHAR(255),
    ADD COLUMN consent_parent_heights_wording VARCHAR(20);

CREATE TABLE athlete_parent_heights (
    id            UUID PRIMARY KEY,
    athlete_id    UUID        NOT NULL UNIQUE REFERENCES athletes (id) ON DELETE CASCADE,
    father_height NUMERIC(4, 1) CHECK (father_height > 0),
    mother_height NUMERIC(4, 1) CHECK (mother_height > 0),
    updated_by    UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL
);
