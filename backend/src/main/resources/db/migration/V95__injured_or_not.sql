-- An athlete is now injured or not, with no steps back to games in between. An injury already at the last
-- step, "ready for games", let the athlete play: it ends on the day it got there, so they stay available.
-- What older injuries recorded (kind, body part, stages, clearance) stays in these tables.
UPDATE athlete_injuries i
SET ended_on = GREATEST(
        i.started_on,
        COALESCE(
            (SELECT max(c.changed_on) FROM injury_stage_changes c WHERE c.injury_id = i.id AND c.stage = 7),
            CURRENT_DATE
        )
    )
WHERE i.ended_on IS NULL AND i.stage = 7;
