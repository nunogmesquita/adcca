-- Erasing someone's data left what their sign-ups for Férias Desportivas and Colónias had copied of the child:
-- the Observações, the NIF, the school year and the birth date, of which only the year stays, as on the athlete.
-- A child with no athlete record goes with the parent who signed them up. Names were dealt with at the time.
UPDATE ferias_desportivas_enrollments s
SET observations = NULL,
    child_nif = NULL,
    child_birth_date = make_date(EXTRACT(YEAR FROM s.child_birth_date)::int, 1, 1)
WHERE EXISTS (SELECT 1 FROM athletes a WHERE a.id = s.athlete_id AND a.anonymized_at IS NOT NULL)
   OR (s.athlete_id IS NULL
       AND EXISTS (SELECT 1 FROM parents p WHERE p.id = s.parent_id AND p.anonymized_at IS NOT NULL));

UPDATE colonias_enrollments s
SET observations = NULL,
    school_year = NULL,
    child_birth_date = make_date(EXTRACT(YEAR FROM s.child_birth_date)::int, 1, 1)
WHERE EXISTS (SELECT 1 FROM athletes a WHERE a.id = s.athlete_id AND a.anonymized_at IS NOT NULL)
   OR (s.athlete_id IS NULL
       AND EXISTS (SELECT 1 FROM parents p WHERE p.id = s.parent_id AND p.anonymized_at IS NOT NULL));
