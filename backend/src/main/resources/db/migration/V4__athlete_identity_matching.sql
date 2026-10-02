-- Supports enrollment duplicate detection (athlete identity matching).
--
-- Adds a trigger-maintained normalized_name column plus lookup indexes on the identity fields.
-- No UNIQUE constraints: the near-miss tier deliberately allows duplicates (twins, common names)
-- through to an admin review queue, so identity enforcement stays in application logic.
--
-- normalized_name is trigger-maintained rather than a GENERATED column because unaccent() is not
-- IMMUTABLE (it depends on a mutable dictionary), so Postgres rejects it in a generated expression.

CREATE EXTENSION IF NOT EXISTS unaccent;

ALTER TABLE athletes
    ADD COLUMN normalized_name VARCHAR(255);

-- Normalization mirrors IdentityNormalizer.normalizeName on the app side:
-- strip diacritics, lowercase, collapse whitespace, trim.
CREATE OR REPLACE FUNCTION athlete_normalize_name(raw TEXT)
    RETURNS TEXT AS $$
    SELECT NULLIF(
        lower(regexp_replace(trim(unaccent(coalesce(raw, ''))), '\s+', ' ', 'g')),
        ''
    );
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION athlete_set_normalized_name()
    RETURNS TRIGGER AS $$
BEGIN
    NEW.normalized_name := athlete_normalize_name(NEW.name);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_athlete_normalized_name
    BEFORE INSERT OR UPDATE OF name ON athletes
    FOR EACH ROW
    EXECUTE FUNCTION athlete_set_normalized_name();

-- Backfill existing rows.
UPDATE athletes
SET normalized_name = athlete_normalize_name(name);

-- ID normalization mirrors IdentityNormalizer.normalizeId: strip non-alphanumerics, uppercase.
-- Unlike unaccent(), this expression is IMMUTABLE, so it can back an expression index and lookups
-- must query through the same expression. IDs are NOT stored normalized (raw value preserved for
-- display); only the index and the lookup predicate use the normalized form.
CREATE OR REPLACE FUNCTION athlete_normalize_id(raw TEXT)
    RETURNS TEXT AS $$
    SELECT NULLIF(upper(regexp_replace(coalesce(raw, ''), '[^A-Za-z0-9]', '', 'g')), '');
$$ LANGUAGE sql IMMUTABLE;

-- Lookup indexes (speed only, not uniqueness). Partial on strong IDs so nulls are not indexed.
CREATE INDEX idx_athletes_cc_norm ON athletes (athlete_normalize_id(cc)) WHERE cc IS NOT NULL;
CREATE INDEX idx_athletes_niss_norm ON athletes (athlete_normalize_id(niss)) WHERE niss IS NOT NULL;
CREATE INDEX idx_athletes_nif_norm ON athletes (athlete_normalize_id(nif)) WHERE nif IS NOT NULL;
CREATE INDEX idx_athletes_health_number_norm
    ON athletes (athlete_normalize_id(health_number)) WHERE health_number IS NOT NULL;
CREATE INDEX idx_athletes_normalized_name_birth_date ON athletes (normalized_name, birth_date);
