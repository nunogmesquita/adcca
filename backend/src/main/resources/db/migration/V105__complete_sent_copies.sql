-- The copy of what a parent sent now also has the athlete's height, weight and whether they study at the
-- Colégio, and each activity's sport and level apart. The copies made before get them once: the athlete's
-- data as it is now, and the activity found by its name (which stands in for the sport when it is gone).
-- Whether they are an educator's child is only kept from now on: the club may have corrected that answer
-- since, so today's is not always the parent's.
UPDATE enrollment_submissions s
SET snapshot = s.snapshot || jsonb_build_object(
    'athlete', jsonb_build_object(
        'height', a.height,
        'weight', a.weight,
        'isCaldinhasStudent', a.is_caldinhas_student
    ) || COALESCE(s.snapshot -> 'athlete', '{}'),
    'activities', COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'sport', COALESCE(found.sport, sent.activity ->> 'name'),
                'level', COALESCE(found.level, '')
            ) || sent.activity
            ORDER BY sent.position
        )
        FROM jsonb_array_elements(s.snapshot -> 'activities') WITH ORDINALITY AS sent (activity, position)
        LEFT JOIN LATERAL (
            SELECT sport, level
            FROM activities
            WHERE season = s.season AND sport || ' ' || level = sent.activity ->> 'name'
            LIMIT 1
        ) found ON TRUE
    ), '[]')
)
FROM athletes a
WHERE a.id = s.athlete_id
  AND s.snapshot IS NOT NULL;
