-- The coach-child discount belongs to the parent, not to each enrollment submission: an admin
-- flag on the parent, or an active coach with the parent's NIF or email (derived, not stored).
ALTER TABLE parents ADD COLUMN coach_child_discount BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE parents SET coach_child_discount = TRUE
WHERE id IN (SELECT parent_id FROM enrollment_submissions WHERE is_coach_child);

ALTER TABLE enrollment_submissions DROP COLUMN is_coach_child;
