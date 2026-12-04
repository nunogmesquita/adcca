-- An edition the system closed because every day was full, as opposed to one an admin closed: it
-- reopens to sign-ups when a place frees.
ALTER TABLE ferias_desportivas_editions ADD COLUMN closed_when_full boolean DEFAULT false NOT NULL;
