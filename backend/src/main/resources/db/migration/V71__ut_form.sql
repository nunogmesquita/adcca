-- The UEFA C session form: objectives linked to princípios, the planned and actual dose, whether
-- each exercise was done, and the optional prevention log and four-question review.
ALTER TABLE ut_plans
    ADD COLUMN goals             JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN planned_rpe       SMALLINT,
    ADD COLUMN planned_minutes   SMALLINT,
    ADD COLUMN physical_emphasis VARCHAR(60),
    ADD COLUMN actual_minutes    SMALLINT,
    ADD COLUMN prevention        JSONB NOT NULL DEFAULT '{}',
    ADD COLUMN review            JSONB NOT NULL DEFAULT '{}';

ALTER TABLE ut_plan_exercises
    ADD COLUMN not_done BOOLEAN NOT NULL DEFAULT FALSE;
