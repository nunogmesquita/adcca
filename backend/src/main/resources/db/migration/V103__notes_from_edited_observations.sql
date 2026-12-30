-- Observações are the parent's words, and the club no longer edits them. What it had put in them after
-- the parent sent the form goes to the athlete's notes, once.
UPDATE athletes a
SET notes = edited.notes
FROM (
    SELECT athlete_id, string_agg(btrim(observations), E'\n\n' ORDER BY created_at) AS notes
    FROM enrollment_submissions
    WHERE snapshot IS NOT NULL
      AND btrim(observations) <> ''
      AND observations IS DISTINCT FROM snapshot ->> 'observations'
    GROUP BY athlete_id
) edited
WHERE a.id = edited.athlete_id;

-- And they say again what the parent wrote.
UPDATE enrollment_submissions
SET observations = snapshot ->> 'observations'
WHERE snapshot IS NOT NULL
  AND observations IS DISTINCT FROM snapshot ->> 'observations';
