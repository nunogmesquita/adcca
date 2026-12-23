-- An exercise's diagram can be drawn in the app; the drawing is kept so it can be changed later.
ALTER TABLE exercises ADD COLUMN drawing jsonb;
