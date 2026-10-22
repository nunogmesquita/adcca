-- Coach model: one full name instead of given and family name.
ALTER TABLE coaches ADD COLUMN full_name VARCHAR(255);
UPDATE coaches SET full_name = name;
ALTER TABLE coaches
    ALTER COLUMN full_name SET NOT NULL,
    DROP COLUMN given_name,
    DROP COLUMN family_name;

-- Where the club pays the coach; optional, stored without spaces.
ALTER TABLE coaches ADD COLUMN iban VARCHAR(25);

-- The TPTD has a grade (Grau I-IV) instead of expiry dates; the UEFA licence keeps its grade and
-- number. Nobody is warned about licence expiry any more, so the dates go.
ALTER TABLE coaches
    ADD COLUMN tptd_grade VARCHAR(10),
    DROP COLUMN tptd_valid_until,
    DROP COLUMN uefa_valid_until;
