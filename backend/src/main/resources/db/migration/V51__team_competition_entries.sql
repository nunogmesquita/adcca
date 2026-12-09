-- A team's season holds several competitions: one entry per phase of a league (1.ª Série, then
-- Fase de Campeão) and its cups. The table of each league entry is worked out from its games, so
-- the standings typed by hand go; only the position stays typed.
ALTER TABLE team_competitions DROP CONSTRAINT team_competitions_team_id_season_key;
ALTER TABLE team_competitions ADD COLUMN phase character varying(60);
ALTER TABLE team_competitions ADD COLUMN kind character varying(10) NOT NULL DEFAULT 'LEAGUE';
UPDATE team_competitions SET phase = serie || '.ª Série' WHERE serie IS NOT NULL;
ALTER TABLE team_competitions
    DROP COLUMN serie,
    DROP COLUMN points,
    DROP COLUMN games_played,
    DROP COLUMN wins,
    DROP COLUMN draws,
    DROP COLUMN losses,
    DROP COLUMN goals_for,
    DROP COLUMN goals_against,
    DROP COLUMN next_opponents;
CREATE INDEX idx_team_competitions_team_season ON team_competitions (team_id, season);

-- A game's série now holds its entry's phase.
ALTER TABLE game_details ALTER COLUMN serie TYPE character varying(60);

-- An official game belongs to one of its team's entries; removing the entry leaves the game's text.
ALTER TABLE game_details ADD COLUMN competition_id uuid
    REFERENCES team_competitions (id) ON DELETE SET NULL;
CREATE INDEX idx_game_details_competition ON game_details (competition_id);

-- Official games already named after their team's competition belong to that entry, and show its phase.
UPDATE game_details g
SET competition_id = c.id, serie = c.phase
FROM team_events e
JOIN teams t ON t.id = e.team_id
JOIN activities a ON a.id = t.activity_id
JOIN team_competitions c ON c.team_id = t.id AND c.season = a.season
WHERE g.event_id = e.id AND g.official AND g.competition = c.competition_name;
