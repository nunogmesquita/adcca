-- Volleyball results are typed set by set; the sets won still go in goals_for/goals_against.
ALTER TABLE game_details ADD COLUMN set_scores jsonb;
ALTER TABLE game_details ADD CONSTRAINT game_details_set_scores_array
    CHECK (set_scores IS NULL OR jsonb_typeof(set_scores) = 'array');
