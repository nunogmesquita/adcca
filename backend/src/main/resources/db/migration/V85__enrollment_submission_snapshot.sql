-- Each submission keeps a frozen copy of what the parent sent (child and parent data as typed, the
-- activities with their prices, the consents with their wording), so later edits never rewrite what
-- the original enrolment said. Older submissions have none.
ALTER TABLE enrollment_submissions ADD COLUMN snapshot JSONB;
