-- An exercise's duration in seconds, so a coach can plan 0:30 as well as whole minutes.
ALTER TABLE exercises ADD COLUMN duration_seconds integer
    CONSTRAINT exercises_duration_seconds_check CHECK (duration_seconds >= 0 AND duration_seconds <= 18000);
UPDATE exercises SET duration_seconds = duration_minutes * 60 WHERE duration_minutes IS NOT NULL;
ALTER TABLE exercises DROP COLUMN duration_minutes;

-- The same field inside saved exercise versions and plan copies.
UPDATE exercise_versions
SET content = (content - 'durationMinutes')
    || jsonb_build_object('durationSeconds', (content ->> 'durationMinutes')::int * 60)
WHERE jsonb_typeof(content -> 'durationMinutes') = 'number';
UPDATE exercise_versions SET content = content - 'durationMinutes' WHERE content ? 'durationMinutes';

UPDATE ut_plan_exercises
SET content = (content - 'durationMinutes')
    || jsonb_build_object('durationSeconds', (content ->> 'durationMinutes')::int * 60)
WHERE jsonb_typeof(content -> 'durationMinutes') = 'number';
UPDATE ut_plan_exercises SET content = content - 'durationMinutes' WHERE content ? 'durationMinutes';
