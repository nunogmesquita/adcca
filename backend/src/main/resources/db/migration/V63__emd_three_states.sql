-- The EMD becomes a per-season state: to do, done but unsigned, done. No expiry or verdict.
ALTER TABLE athlete_emd ADD COLUMN season varchar(20);
ALTER TABLE athlete_emd ADD COLUMN status varchar(16);

-- A valid, fit exam counts as done this season; anything else starts again as to do (no row).
UPDATE athlete_emd
SET season = (SELECT name FROM seasons WHERE is_active LIMIT 1),
    status = 'DONE'
WHERE fit AND expires_on >= CURRENT_DATE;
DELETE FROM athlete_emd WHERE status IS NULL OR season IS NULL;

ALTER TABLE athlete_emd
    ALTER COLUMN season SET NOT NULL,
    ALTER COLUMN status SET NOT NULL,
    DROP COLUMN expires_on,
    DROP COLUMN fit,
    DROP CONSTRAINT athlete_emd_athlete_id_key,
    ADD CONSTRAINT athlete_emd_athlete_season_key UNIQUE (athlete_id, season),
    ADD CONSTRAINT athlete_emd_status_check CHECK (status IN ('TODO', 'UNSIGNED', 'DONE'));
