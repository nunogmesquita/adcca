-- Who gave the physical monitoring declaration, when, and on which wording of the form.
ALTER TABLE enrollment_submissions
    ADD COLUMN consent_physical_at      TIMESTAMPTZ,
    ADD COLUMN consent_physical_by      VARCHAR(255),
    ADD COLUMN consent_physical_wording VARCHAR(20);
