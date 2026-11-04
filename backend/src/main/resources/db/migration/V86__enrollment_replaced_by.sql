-- A parent who swaps activity A for a full activity B keeps A until B has a place: A points to the
-- waitlisted B, and when B is promoted, A is cancelled. Cleared if B is cancelled first.
ALTER TABLE enrollments
    ADD COLUMN replaced_by_enrollment_id UUID REFERENCES enrollments (id) ON DELETE SET NULL;

CREATE INDEX idx_enrollments_replaced_by ON enrollments (replaced_by_enrollment_id)
    WHERE replaced_by_enrollment_id IS NOT NULL;
