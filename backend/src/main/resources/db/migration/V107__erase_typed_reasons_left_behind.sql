-- Erasing someone's data left what admins and coaches had typed about them, which can tell of health or of family
-- trouble: why fees were suspended, why a price was changed or credit given, and what was written down at
-- trainings. Amounts, dates and attendance stay. 'Removido' goes where the column requires a reason.
UPDATE fee_suspensions s
SET reason = 'Removido'
WHERE EXISTS (SELECT 1 FROM athletes a WHERE a.id = s.athlete_id AND a.anonymized_at IS NOT NULL)
   OR EXISTS (SELECT 1 FROM parents p WHERE p.id = s.parent_id AND p.anonymized_at IS NOT NULL)
   OR EXISTS (SELECT 1 FROM enrollments e JOIN athletes a ON a.id = e.athlete_id
              WHERE e.id = s.enrollment_id AND a.anonymized_at IS NOT NULL);

UPDATE parent_credits c
SET reason = 'Removido'
FROM parents p
WHERE p.id = c.parent_id
  AND p.anonymized_at IS NOT NULL;

UPDATE equipment_orders o
SET override_reason = NULL
WHERE o.override_reason IS NOT NULL
  AND (EXISTS (SELECT 1 FROM athletes a WHERE a.id = o.athlete_id AND a.anonymized_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM parents p WHERE p.id = o.parent_id AND p.anonymized_at IS NOT NULL));

UPDATE enrollments e
SET fee_override_note = NULL
FROM athletes a
WHERE a.id = e.athlete_id
  AND a.anonymized_at IS NOT NULL
  AND e.fee_override_note IS NOT NULL;

UPDATE session_attendance s
SET note = NULL, absence_reason = NULL, sleep = NULL, fatigue = NULL, stress = NULL, soreness = NULL
FROM athletes a
WHERE a.id = s.athlete_id
  AND a.anonymized_at IS NOT NULL;
