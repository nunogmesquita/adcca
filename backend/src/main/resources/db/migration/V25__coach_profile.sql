-- Coach profile: split names (Cognito requires given and family name), licence, account lifecycle.
ALTER TABLE coaches
    ADD COLUMN given_name VARCHAR(100),
    ADD COLUMN family_name VARCHAR(100),
    -- COACH may have a login; STAFF (a delegado, a physio...) never does.
    ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'COACH',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN cc_validity DATE,
    ADD COLUMN license_number VARCHAR(30),
    ADD COLUMN license_level VARCHAR(10),
    ADD COLUMN license_valid_until DATE,
    ADD COLUMN invited_at TIMESTAMPTZ,
    ADD COLUMN activated_at TIMESTAMPTZ,
    ADD COLUMN profile_completed_at TIMESTAMPTZ;

-- Existing names: the first word is the given name, the rest the family name. An admin can correct
-- them on the coach page. A single word has no family name.
UPDATE coaches SET
    given_name = split_part(btrim(name), ' ', 1),
    family_name = NULLIF(btrim(substr(btrim(name), length(split_part(btrim(name), ' ', 1)) + 1)), '');

-- Coaches who already have a login were invited before this migration.
UPDATE coaches SET invited_at = created_at WHERE cognito_sub IS NOT NULL;

CREATE INDEX idx_coaches_email_lower ON coaches (lower(email));
