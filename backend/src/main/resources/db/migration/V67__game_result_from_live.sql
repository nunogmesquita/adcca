-- The live record writes the game's result. Where the result came from, and how far the live
-- record has got, are kept beside it.
ALTER TABLE game_details
    ADD COLUMN result_source varchar(10),
    ADD COLUMN live_state varchar(12) NOT NULL DEFAULT 'NONE',
    ADD CONSTRAINT game_details_result_source_check CHECK (result_source IN ('LIVE', 'TYPED')),
    ADD CONSTRAINT game_details_live_state_check CHECK (live_state IN ('NONE', 'IN_PROGRESS', 'FINISHED'));

-- Every result saved so far was typed by hand.
UPDATE game_details SET result_source = 'TYPED' WHERE goals_for IS NOT NULL;

-- How far each live record has got.
UPDATE game_details gd
SET live_state = CASE
    WHEN EXISTS (SELECT 1 FROM game_events e WHERE e.event_id = gd.event_id AND e.type = 'FINISH') THEN 'FINISHED'
    ELSE 'IN_PROGRESS'
END
WHERE EXISTS (SELECT 1 FROM game_events e WHERE e.event_id = gd.event_id AND e.type = 'KICKOFF');

-- A game recorded live with no typed result takes the live score.
UPDATE game_details gd
SET goals_for = (SELECT count(*) FROM game_events e WHERE e.event_id = gd.event_id AND e.type = 'GOAL' AND e.team = 'US'),
    goals_against = (SELECT count(*) FROM game_events e WHERE e.event_id = gd.event_id AND e.type = 'GOAL' AND e.team = 'THEM'),
    result_source = 'LIVE'
WHERE gd.goals_for IS NULL AND gd.live_state <> 'NONE';
