-- Trainings on national holidays (bug round 2026-12-17).
--
-- Since 11 Dec 2026 generating a season's trainings keeps the ones on national holidays; the
-- coach cancels those they don't want. Teams generated before then have none. This adds them on
-- the holidays still to come in 2026/2027, as generating again would: one per slot of the team's
-- schedule, inside its training period, not on the team's own pauses, and only where that
-- training isn't there yet.
--
-- The dates are PortugueseHolidays for the 2026/2027 season window (Easter 2027: 28 Mar).
INSERT INTO team_events (id, team_id, type, starts_at, ends_at, location, version, created_at, updated_at)
SELECT gen_random_uuid(),
       t.id,
       'TRAINING',
       (h.day + (slot ->> 'startTime')::time) AT TIME ZONE 'Europe/Lisbon',
       (h.day + (slot ->> 'endTime')::time) AT TIME ZONE 'Europe/Lisbon',
       a.location,
       0,
       now(),
       now()
FROM team_seasons s
JOIN teams t ON t.id = s.team_id
JOIN activities a ON a.id = t.activity_id
CROSS JOIN (VALUES (DATE '2026-12-25'),
                   (DATE '2027-01-01'),
                   (DATE '2027-02-09'),
                   (DATE '2027-03-26'),
                   (DATE '2027-03-28'),
                   (DATE '2027-04-25'),
                   (DATE '2027-05-01'),
                   (DATE '2027-05-27'),
                   (DATE '2027-06-10')) AS h(day)
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(t.schedule, a.schedule)) AS slot
WHERE a.season = '2026/2027'
  AND s.generated_at < TIMESTAMPTZ '2026-12-12 00:00:00+00'
  AND h.day >= CURRENT_DATE
  AND h.day BETWEEN s.training_start AND s.training_end
  AND slot ->> 'weekday' = to_char(h.day, 'FMDAY')
  AND NOT EXISTS (
      SELECT 1 FROM season_blackouts b
      WHERE b.team_id = t.id AND b.kind = 'TEAM' AND h.day BETWEEN b.start_date AND b.end_date)
  AND NOT EXISTS (
      SELECT 1 FROM team_events e
      WHERE e.team_id = t.id
        AND e.type = 'TRAINING'
        AND e.starts_at = (h.day + (slot ->> 'startTime')::time) AT TIME ZONE 'Europe/Lisbon');
