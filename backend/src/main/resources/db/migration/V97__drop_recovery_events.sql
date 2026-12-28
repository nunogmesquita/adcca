-- "Recuperação" is no longer a kind of event. None was created; one that slipped in stays as "Outro".
UPDATE team_events SET type = 'OTHER' WHERE type = 'RECOVERY';
