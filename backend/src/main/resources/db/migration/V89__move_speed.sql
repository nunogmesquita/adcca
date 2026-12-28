-- How fast a move plays, in the app and in its video: 1 is the usual pace. Versions and game plans saved
-- before this have no speed in their copy, which reads as 1.
ALTER TABLE tactical_moves
    ADD COLUMN speed numeric(3, 2) DEFAULT 1 NOT NULL,
    ADD CONSTRAINT chk_tactical_moves_speed CHECK (speed BETWEEN 0.5 AND 2);
