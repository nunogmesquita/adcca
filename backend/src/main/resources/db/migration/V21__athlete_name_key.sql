-- Duplicate detection: match candidates on the first+last name key, not the full name.
--
-- V4 pre-selected near-miss candidates by full normalized_name, so "João Silva" and
-- "João Pedro Silva" (same birth date) were never fetched even though AthleteIdentityMatcher treats
-- them as a near miss. name_key mirrors IdentityNormalizer.nameKey: "first::last" of the normalized
-- name (single-token names use the token on both sides).

ALTER TABLE athletes
    ADD COLUMN name_key VARCHAR(255);

CREATE OR REPLACE FUNCTION athlete_name_key(normalized TEXT)
    RETURNS TEXT AS $$
    SELECT CASE
        WHEN normalized IS NULL THEN NULL
        ELSE split_part(normalized, ' ', 1) || '::' || regexp_replace(normalized, '^.* ', '')
    END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION athlete_set_normalized_name()
    RETURNS TRIGGER AS $$
BEGIN
    NEW.normalized_name := athlete_normalize_name(NEW.name);
    NEW.name_key := athlete_name_key(NEW.normalized_name);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

UPDATE athletes
SET name_key = athlete_name_key(normalized_name);

CREATE INDEX idx_athletes_name_key_birth_date ON athletes (name_key, birth_date);
