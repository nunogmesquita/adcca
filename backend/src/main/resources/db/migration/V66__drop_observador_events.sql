-- The Observador is gone from the live game: its lines (possessions, recoveries, losses, duels and
-- goalkeeper actions) go, and so do the detail fields only they carried.
DELETE FROM game_events WHERE type IN ('POSSESSION', 'RECOVERY', 'LOSS', 'DUEL', 'GK_ACTION');

UPDATE game_events
SET details = details - 'zone' - 'endZone' - 'origin' - 'moment' - 'passes'
WHERE details ?| ARRAY['zone', 'endZone', 'origin', 'moment', 'passes'];
