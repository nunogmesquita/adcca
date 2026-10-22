-- Coach model: one full name instead of given and family name.
ALTER TABLE coaches ADD COLUMN full_name VARCHAR(255);
UPDATE coaches SET full_name = name;
ALTER TABLE coaches
    ALTER COLUMN full_name SET NOT NULL,
    DROP COLUMN given_name,
    DROP COLUMN family_name;

-- Where the club pays the coach; optional, stored without spaces.
ALTER TABLE coaches ADD COLUMN iban VARCHAR(25);
