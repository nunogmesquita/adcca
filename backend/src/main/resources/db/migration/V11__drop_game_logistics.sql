-- Travel, training on the day and the meal were noted per game on the month plan; the club does
-- not use them, so they are gone. The planned tactic stays: the live game starts from it.
ALTER TABLE game_details
    DROP COLUMN travel,
    DROP COLUMN trains_on_day,
    DROP COLUMN meal;
