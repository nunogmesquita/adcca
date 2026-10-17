-- Optional declaration on the enrollment, like the image one: the guardian lets the club record the
-- athlete's physical tests, load and injuries. Null means it was never asked.
ALTER TABLE enrollment_submissions ADD COLUMN consent_physical BOOLEAN;
