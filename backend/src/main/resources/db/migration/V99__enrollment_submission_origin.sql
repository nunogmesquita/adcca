-- Who made each enrolment: the parent (public form, renewal or portal) or the club. NULL on the ones
-- made before it was recorded, as nothing tells them apart.
ALTER TABLE enrollment_submissions ADD COLUMN origin character varying(20);
ALTER TABLE enrollment_submissions
    ADD CONSTRAINT chk_enrollment_submissions_origin CHECK (origin IN ('PARENT', 'CLUB'));
