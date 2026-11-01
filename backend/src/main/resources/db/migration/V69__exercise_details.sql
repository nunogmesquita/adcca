-- What an exercise trains and how it is set up. The older text columns stay: they are the UEFA C form.
ALTER TABLE exercises ADD COLUMN details JSONB NOT NULL DEFAULT '{}';
