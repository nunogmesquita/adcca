-- The image consent belongs to the athlete, not to an enrolment. enrollment_submissions.consent_image
-- stays only as the record of what each form said.
ALTER TABLE athletes ADD COLUMN image_consent boolean;

-- Until now the latest enrolment decided.
UPDATE athletes a
SET image_consent = latest.consent_image
FROM (
    SELECT DISTINCT ON (athlete_id) athlete_id, consent_image
    FROM enrollment_submissions
    ORDER BY athlete_id, created_at DESC
) latest
WHERE latest.athlete_id = a.id;
