-- Parents now edit their own and their children's data in the portal, while the club edits the same rows
-- in the admin panel. A version column lets the second of two concurrent saves fail instead of
-- silently overwriting the first.
ALTER TABLE parents ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE athletes ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
