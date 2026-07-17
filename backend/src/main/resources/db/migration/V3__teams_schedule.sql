-- Add schedule column to teams (nullable JSONB — inherits from activity if null)
ALTER TABLE teams ADD COLUMN schedule JSONB DEFAULT NULL;
