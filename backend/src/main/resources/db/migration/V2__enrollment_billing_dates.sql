-- Adds date-driven billing fields to enrollments:
--   effective_start_date  the date from which the enrollment is billed (later of activity start
--                          date and enrollment date); drives join-month proration
--   join_month_fee_percentage  optional admin override (0-100) of the join-month proration percentage

ALTER TABLE enrollments
    ADD COLUMN effective_start_date DATE,
    ADD COLUMN join_month_fee_percentage INTEGER;

-- Backfill existing rows: use the enrollment creation date as the effective start.
UPDATE enrollments
SET effective_start_date = created_at::date
WHERE effective_start_date IS NULL;

ALTER TABLE enrollments
    ALTER COLUMN effective_start_date SET NOT NULL;

-- Guard the override range at the database level.
ALTER TABLE enrollments
    ADD CONSTRAINT chk_join_month_fee_percentage
        CHECK (join_month_fee_percentage IS NULL
               OR (join_month_fee_percentage >= 0 AND join_month_fee_percentage <= 100));
