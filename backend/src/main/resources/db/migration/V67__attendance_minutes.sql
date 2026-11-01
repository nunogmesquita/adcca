-- How long a late athlete actually trained. Null means the whole session.
ALTER TABLE session_attendance ADD COLUMN minutes INTEGER CHECK (minutes >= 0);
