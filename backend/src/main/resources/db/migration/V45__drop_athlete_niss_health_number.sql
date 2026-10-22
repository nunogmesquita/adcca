-- NISS and health number are no longer collected or read (see the code change that preceded this).
DROP INDEX IF EXISTS idx_athletes_niss_norm;
DROP INDEX IF EXISTS idx_athletes_health_number_norm;

ALTER TABLE athletes
    DROP COLUMN niss,
    DROP COLUMN health_number;
