-- Duplicate-review queue: near-miss (name+birthDate) matches detected when a new enrollment is
-- created for an athlete that resembles an existing one. These are allowed through (non-blocking)
-- and surfaced to an admin to resolve or dismiss.
--
-- pair_key is a stable, order-independent key for the (new, matched) athlete pair, so a DISMISSED
-- review permanently suppresses future flags for the same two athletes (they are confirmed distinct).

CREATE TABLE duplicate_review (
    id UUID PRIMARY KEY,
    new_athlete_id UUID NOT NULL REFERENCES athletes(id),
    matched_athlete_id UUID NOT NULL REFERENCES athletes(id),
    pair_key VARCHAR(73) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_duplicate_review_status CHECK (status IN ('PENDING', 'RESOLVED', 'DISMISSED')),
    CONSTRAINT chk_duplicate_review_distinct CHECK (new_athlete_id <> matched_athlete_id)
);

-- One live (PENDING) review per athlete pair; avoids piling duplicate flags for the same pair.
CREATE UNIQUE INDEX uq_duplicate_review_pending_pair
    ON duplicate_review (pair_key)
    WHERE status = 'PENDING';

CREATE INDEX idx_duplicate_review_status ON duplicate_review (status);
CREATE INDEX idx_duplicate_review_pair_key ON duplicate_review (pair_key);
