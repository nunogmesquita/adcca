-- Extra guardians of an athlete who may use the parent portal. The main guardian stays
-- athletes.parent_id: billing, emails and enrolments go there only. Added by an admin.
CREATE TABLE athlete_co_guardians (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    parent_id uuid NOT NULL,
    created_by character varying(255),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT athlete_co_guardians_pkey PRIMARY KEY (id),
    CONSTRAINT athlete_co_guardians_athlete_parent_key UNIQUE (athlete_id, parent_id),
    CONSTRAINT athlete_co_guardians_athlete_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE,
    CONSTRAINT athlete_co_guardians_parent_fkey FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
);
CREATE INDEX idx_athlete_co_guardians_parent ON athlete_co_guardians (parent_id);
