-- "Esforço e bem-estar" starts off. Trainings that had it on only because the old season-wide
-- setting did, or by mistake, go back to off; the ones with an answer keep it, and their answers.
UPDATE team_events e
SET wellness = false
WHERE e.wellness
  AND NOT EXISTS (
      SELECT 1
      FROM session_attendance a
      WHERE a.event_id = e.id
        AND (a.rpe IS NOT NULL OR a.sleep IS NOT NULL OR a.fatigue IS NOT NULL
             OR a.stress IS NOT NULL OR a.soreness IS NOT NULL)
  );
