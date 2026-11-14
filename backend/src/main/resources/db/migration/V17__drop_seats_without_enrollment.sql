-- Cancelling an enrollment used to leave the athlete on the team. A team takes any athlete with an
-- ACTIVE enrollment in its sport that season, so a seat on this season's teams without one is stale.
-- Past seasons keep their rosters as history.
DELETE FROM team_athletes ta
USING teams t, activities a, seasons s
WHERE ta.team_id = t.id
  AND t.activity_id = a.id
  AND s.name = a.season
  AND s.is_active
  AND NOT EXISTS (
      SELECT 1
      FROM enrollments e
      JOIN activities ea ON ea.id = e.activity_id
      WHERE e.athlete_id = ta.athlete_id
        AND ea.season = a.season
        AND ea.sport = a.sport
        AND e.status = 'ACTIVE'
  );
