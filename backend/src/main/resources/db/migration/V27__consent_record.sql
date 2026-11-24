-- Consents are no longer assumed: null means the guardian has not answered yet (an enrolment made by
-- the club, for instance). Each answer records when, where and against which wording it was given.
ALTER TABLE enrollment_submissions ALTER COLUMN consent_cancel DROP NOT NULL;
ALTER TABLE enrollment_submissions ALTER COLUMN consent_data DROP NOT NULL;
ALTER TABLE enrollment_submissions ADD COLUMN consented_at timestamp with time zone;
ALTER TABLE enrollment_submissions ADD COLUMN consent_source character varying(20);
ALTER TABLE enrollment_submissions ADD COLUMN consent_policy_version character varying(20);
