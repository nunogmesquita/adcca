-- What an exercise needs, from a fixed list, with how many of each.
ALTER TABLE exercises ADD COLUMN materials jsonb NOT NULL DEFAULT '[]';
