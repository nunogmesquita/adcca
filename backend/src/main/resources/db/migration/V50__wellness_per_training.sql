-- The wellness questions are asked training by training, not for a whole season.
ALTER TABLE team_events ADD COLUMN wellness boolean NOT NULL DEFAULT false;

UPDATE team_events e
SET wellness = true
FROM team_seasons s
WHERE s.team_id = e.team_id AND s.wellness_enabled AND e.type = 'TRAINING';

ALTER TABLE team_seasons DROP COLUMN wellness_enabled;
