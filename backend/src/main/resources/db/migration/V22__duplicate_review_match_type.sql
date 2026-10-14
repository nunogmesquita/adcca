-- Duplicate reviews now also record strong-ID (CC/NISS/NIF/health number) matches, not only
-- name+birth-date near misses. Existing rows were all near misses.

ALTER TABLE duplicate_review
    ADD COLUMN match_type VARCHAR(20) NOT NULL DEFAULT 'NEAR_MISS',
    ADD CONSTRAINT chk_duplicate_review_match_type CHECK (match_type IN ('CONFIDENT', 'NEAR_MISS'));
