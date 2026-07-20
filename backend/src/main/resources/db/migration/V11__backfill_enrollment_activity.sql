-- Backfill activity_id for enrollments that have NULL activity
UPDATE enrollments
SET activity_id = sub.activity_id
FROM (
    SELECT e.id AS enrollment_id, a.id AS activity_id
    FROM enrollments e
    JOIN enrollment_submissions es ON e.submission_id = es.id
    JOIN activities a ON a.sport = e.sport AND a.season = es.season
    JOIN levels l ON a.level_id = l.id AND l.group_key = e.level_group
    WHERE e.activity_id IS NULL
) sub
WHERE enrollments.id = sub.enrollment_id;
