-- Players hurt in a live game whose injury the coach chose not to record: the alert stops for them.
ALTER TABLE game_details ADD COLUMN injuries_waived jsonb NOT NULL DEFAULT '[]'::jsonb;
