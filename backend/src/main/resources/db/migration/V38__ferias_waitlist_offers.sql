-- A place offered to a child on the Férias waiting list. While open, its days count as taken; the
-- parent accepts or refuses each day in the portal before it expires (48 hours, or 18:00 the day
-- before the first offered day if sooner). Refused and expired days leave the waiting list.
CREATE TABLE ferias_offers (
    id                       uuid PRIMARY KEY,
    waitlisted_enrollment_id uuid        NOT NULL REFERENCES ferias_desportivas_enrollments (id) ON DELETE CASCADE,
    days                     jsonb       NOT NULL,
    accepted_days            jsonb       NOT NULL DEFAULT '[]'::jsonb,
    -- OPEN, ANSWERED, EXPIRED or WITHDRAWN (the admin confirmed the days directly, or cancelled).
    status                   character varying(20) NOT NULL,
    expires_at               timestamp with time zone NOT NULL,
    answered_at              timestamp with time zone,
    created_at               timestamp with time zone NOT NULL
);

CREATE INDEX idx_ferias_offers_enrollment ON ferias_offers (waitlisted_enrollment_id);
CREATE INDEX idx_ferias_offers_open ON ferias_offers (expires_at) WHERE status = 'OPEN';
