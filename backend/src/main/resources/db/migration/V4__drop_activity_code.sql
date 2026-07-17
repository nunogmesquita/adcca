-- Remove the activity code column (no longer needed — activities are identified by sport+level+season)
DROP INDEX IF EXISTS idx_activities_code;
ALTER TABLE activities DROP CONSTRAINT IF EXISTS activities_code_key;
ALTER TABLE activities DROP COLUMN IF EXISTS code;
