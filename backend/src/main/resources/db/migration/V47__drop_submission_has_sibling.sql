-- The sibling discount is derived from the athlete's siblings (or a parent with several
-- athletes), so the flag stored on each enrollment submission goes away.
ALTER TABLE enrollment_submissions DROP COLUMN has_sibling;
