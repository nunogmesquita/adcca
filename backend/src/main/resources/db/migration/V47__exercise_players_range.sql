-- The number of players can be a range: players is the lower end, players_max the upper one.
ALTER TABLE exercises ADD COLUMN players_max integer;
ALTER TABLE exercises ADD CONSTRAINT exercises_players_max_check
    CHECK (players_max IS NULL OR (players IS NOT NULL AND players_max >= players AND players_max <= 40));
