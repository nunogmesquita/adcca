-- Trainings follow the schedule on their own (other sports round, 2026-12-23).
--
-- scheduled_start is the time the schedule gave a training, kept when a coach moves it, so that day
-- is not filled again. automatic says nobody has touched it since: those follow the schedule.
ALTER TABLE team_events
    ADD COLUMN scheduled_start timestamptz,
    ADD COLUMN automatic boolean NOT NULL DEFAULT false;

-- The trainings a coach deleted, so they never come back.
CREATE TABLE skipped_trainings (
    id              uuid PRIMARY KEY,
    team_id         uuid NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    scheduled_start timestamptz NOT NULL,
    created_at      timestamptz NOT NULL,
    updated_at      timestamptz NOT NULL,
    CONSTRAINT uq_skipped_trainings UNIQUE (team_id, scheduled_start)
);

-- The trainings already there: one at a time the schedule gives came from it, and it is untouched
-- when nobody saved it again or gave it anything of its own.
UPDATE team_events e
SET scheduled_start = e.starts_at,
    automatic = e.version = 0
        AND e.series_id IS NULL
        AND e.title IS NULL
        AND e.notes IS NULL
        AND NOT e.wellness
        AND e.location IS NOT DISTINCT FROM a.location
        AND (e.ends_at AT TIME ZONE 'Europe/Lisbon')::time = (slot ->> 'endTime')::time
FROM teams t
JOIN activities a ON a.id = t.activity_id
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(t.schedule, a.schedule)) AS slot
WHERE e.team_id = t.id
  AND e.type = 'TRAINING'
  AND slot ->> 'weekday' = to_char(e.starts_at AT TIME ZONE 'Europe/Lisbon', 'FMDAY')
  AND (e.starts_at AT TIME ZONE 'Europe/Lisbon')::time = (slot ->> 'startTime')::time;

-- Where a team's trainings were created and one still to come is missing, the coach removed or moved it.
INSERT INTO skipped_trainings (id, team_id, scheduled_start, created_at, updated_at)
SELECT gen_random_uuid(), gap.team_id, gap.starts_at, now(), now()
FROM (
    SELECT DISTINCT t.id AS team_id, (d.day::date + (slot ->> 'startTime')::time) AT TIME ZONE 'Europe/Lisbon' AS starts_at
    FROM team_seasons s
    JOIN teams t ON t.id = s.team_id
    JOIN activities a ON a.id = t.activity_id
    CROSS JOIN LATERAL jsonb_array_elements(COALESCE(t.schedule, a.schedule)) AS slot
    CROSS JOIN LATERAL generate_series(
        GREATEST(s.training_start, CURRENT_DATE)::timestamp, s.training_end::timestamp, interval '1 day') AS d(day)
    WHERE s.generated_at IS NOT NULL
      AND slot ->> 'weekday' = to_char(d.day, 'FMDAY')
) gap
WHERE NOT EXISTS (
    SELECT 1 FROM team_events e
    WHERE e.team_id = gap.team_id AND e.type = 'TRAINING' AND e.starts_at = gap.starts_at);
