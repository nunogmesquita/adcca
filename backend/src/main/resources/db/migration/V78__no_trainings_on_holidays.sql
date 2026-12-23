-- Nobody trains on national holidays (other sports round, 2026-12-23).
--
-- Trainings are no longer created on them. The ones V62 and the coaches' button created that are
-- still to come go, in every sport, unless someone edited, planned or took attendance for them.
--
-- The dates are PortugueseHolidays for the 2026/2027 season window (Easter 2027: 28 Mar).
DELETE FROM team_events e
USING teams t, activities a
WHERE t.id = e.team_id
  AND a.id = t.activity_id
  AND a.season = '2026/2027'
  AND e.type = 'TRAINING'
  AND e.automatic
  AND e.starts_at > now()
  AND (e.starts_at AT TIME ZONE 'Europe/Lisbon')::date IN (
      DATE '2026-12-25', DATE '2027-01-01', DATE '2027-02-09', DATE '2027-03-26', DATE '2027-03-28',
      DATE '2027-04-25', DATE '2027-05-01', DATE '2027-05-27', DATE '2027-06-10')
  AND NOT EXISTS (SELECT 1 FROM ut_plans p WHERE p.event_id = e.id)
  AND NOT EXISTS (SELECT 1 FROM session_attendance s WHERE s.event_id = e.id)
  AND NOT EXISTS (SELECT 1 FROM function_docs d WHERE d.event_id = e.id)
  AND NOT EXISTS (SELECT 1 FROM media_links m WHERE m.event_id = e.id);
