-- What the live log needs for match analysis: the detail of each line, the tactics a team plays,
-- and the tactic planned for a game.
ALTER TABLE game_events ADD COLUMN details JSONB NOT NULL DEFAULT '{}';
ALTER TABLE teams ADD COLUMN tactics JSONB NOT NULL DEFAULT '["GR+3x1", "GR+4x0"]';
ALTER TABLE game_details ADD COLUMN planned_tactic VARCHAR(20);
