-- When an archived EE came back by signing up again (a camp or a club enrolment with the same
-- email): the bell shows it for a couple of weeks, so the admin knows why they are active.
ALTER TABLE parents ADD COLUMN reactivated_at timestamp with time zone;
