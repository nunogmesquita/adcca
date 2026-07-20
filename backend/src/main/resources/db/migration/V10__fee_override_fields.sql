-- Add fee override fields to athletes (total monthly fee override)
ALTER TABLE athletes
    ADD COLUMN fee_override_amount NUMERIC(10, 2),
    ADD COLUMN fee_override_note VARCHAR(500);

-- Add fee override fields to enrollments (per-enrollment fee override)
ALTER TABLE enrollments
    ADD COLUMN fee_override_amount NUMERIC(10, 2),
    ADD COLUMN fee_override_note VARCHAR(500);
