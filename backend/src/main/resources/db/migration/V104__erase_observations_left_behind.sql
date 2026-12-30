-- Erasing an athlete's data left what the parent had written in the Observações of their enrolments.
UPDATE enrollment_submissions s
SET observations = NULL
FROM athletes a
WHERE a.id = s.athlete_id
  AND a.anonymized_at IS NOT NULL
  AND s.observations IS NOT NULL;
