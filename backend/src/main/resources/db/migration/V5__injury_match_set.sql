-- A volleyball game has no clock: an injury in a game says the set instead of the minute.
ALTER TABLE athlete_injuries ADD COLUMN match_set smallint;
ALTER TABLE athlete_injuries ADD CONSTRAINT athlete_injuries_match_set_check CHECK (match_set BETWEEN 1 AND 5);
-- The volleyball actions have longer names.
ALTER TABLE athlete_injuries ALTER COLUMN action TYPE varchar(20);
