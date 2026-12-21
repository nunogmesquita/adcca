-- Whether a training's plan runs the goalkeepers in their own lane beside the field players.
ALTER TABLE ut_plans ADD COLUMN split_goalkeepers BOOLEAN NOT NULL DEFAULT TRUE;
