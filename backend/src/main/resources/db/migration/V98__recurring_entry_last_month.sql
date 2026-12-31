-- The monthly copies of recurring records are now made by a daily job, so a day it did not run is caught
-- up on the next. It has to know which months are done: without that, a copy the admin deletes would be
-- back the next morning.
ALTER TABLE financial_entries ADD COLUMN last_generated_month date;

-- This month was done by the job of the 1st at 07:00. On the 1st itself it may not have run yet: that
-- day counts for the month before, and the daily job looks for this month's copies before making any.
UPDATE financial_entries
SET last_generated_month = date_trunc('month', (now() AT TIME ZONE 'Europe/Lisbon') - interval '1 day')::date
WHERE is_recurring AND parent_entry_id IS NULL;
