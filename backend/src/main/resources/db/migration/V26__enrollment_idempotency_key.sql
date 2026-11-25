-- The key the enrollment form sends with a sign-up, so a retry of the same submission (slow network,
-- double tap) returns the first result instead of creating a second athlete.
ALTER TABLE enrollment_submissions ADD COLUMN idempotency_key character varying(64);
CREATE UNIQUE INDEX uq_enrollment_submissions_idempotency_key ON enrollment_submissions (idempotency_key)
    WHERE idempotency_key IS NOT NULL;
