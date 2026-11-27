-- Money owed back to a family for a Férias booking: days removed or a booking cancelled after it
-- was paid, or a payment made on a reference that was no longer valid. Férias never become account
-- credit; the club refunds by hand and marks the refund done.
CREATE TABLE ferias_refunds (
    id            uuid PRIMARY KEY,
    enrollment_id uuid           NOT NULL REFERENCES ferias_desportivas_enrollments (id) ON DELETE CASCADE,
    amount        numeric(10, 2) NOT NULL CHECK (amount > 0),
    reason        character varying(500) NOT NULL,
    created_at    timestamp with time zone NOT NULL,
    refunded_at   timestamp with time zone,
    refunded_by   character varying(255)
);

CREATE INDEX idx_ferias_refunds_enrollment ON ferias_refunds (enrollment_id);
CREATE INDEX idx_ferias_refunds_pending ON ferias_refunds (created_at) WHERE refunded_at IS NULL;
