-- A parent who says on the public form that their child is a coach's child, without matching an
-- active coach, is queued here for an admin to approve (sets the parent's coach-child flag) or
-- dismiss.
CREATE TABLE coach_child_claim (
    id UUID PRIMARY KEY,
    parent_id UUID NOT NULL REFERENCES parents(id),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_coach_child_claim_status CHECK (status IN ('PENDING', 'APPROVED', 'DISMISSED'))
);

-- One open claim per parent, however many athletes they enrol.
CREATE UNIQUE INDEX uq_coach_child_claim_pending_parent
    ON coach_child_claim (parent_id)
    WHERE status = 'PENDING';
