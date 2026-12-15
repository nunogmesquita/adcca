-- The formation is picked during the live analysis; a game no longer has a planned one.
ALTER TABLE game_details
    DROP COLUMN planned_tactic;
