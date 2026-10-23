-- The bell flags cancelled enrollments whose already-issued invoices nobody has settled yet, and
-- athletes the parent archived by removing their last activity.
ALTER TABLE enrollments ADD COLUMN cancelled_at TIMESTAMPTZ;
ALTER TABLE enrollments ADD COLUMN billing_settled_at TIMESTAMPTZ;

UPDATE enrollments SET cancelled_at = updated_at WHERE status = 'CANCELLED';

ALTER TABLE athletes ADD COLUMN archived_reason VARCHAR(40);
