-- Lifecycle history of an athlete: archived (with why), restored, guardian changed, anonymized,
-- permanently deleted. athlete_id has no foreign key on purpose: the HARD_DELETED event must outlive
-- the athlete row. Details never hold personal data once an athlete is anonymized or deleted.
CREATE TABLE athlete_events (
    id UUID PRIMARY KEY,
    athlete_id UUID NOT NULL,
    type VARCHAR(30) NOT NULL,
    reason VARCHAR(40),
    actor VARCHAR(255) NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_athlete_events_type
        CHECK (type IN ('ARCHIVED', 'RESTORED', 'PARENT_CHANGED', 'ANONYMIZED', 'HARD_DELETED'))
);

CREATE INDEX idx_athlete_events_athlete ON athlete_events (athlete_id, created_at);
