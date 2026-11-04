-- What changed in a family's data, and who changed it: one row per save in the parent portal or the
-- admin panel, plus the parent's requests to change their sign-in email. The admin bell lists the
-- parent's rows until an admin marks them seen. Rows are deleted when the family's data is erased.
CREATE TABLE parent_change_log (
    id               UUID PRIMARY KEY,
    parent_id        UUID         NOT NULL REFERENCES parents (id) ON DELETE CASCADE,
    athlete_id       UUID REFERENCES athletes (id) ON DELETE CASCADE,
    kind             VARCHAR(30)  NOT NULL,
    actor            VARCHAR(20)  NOT NULL,
    -- [{"field": "phone", "from": "...", "to": "..."}]
    changes          JSONB        NOT NULL DEFAULT '[]',
    -- Set when a new birth date no longer fits one of the child's current activities.
    out_of_age_group BOOLEAN      NOT NULL DEFAULT FALSE,
    requested_email  VARCHAR(255),
    note             TEXT,
    status           VARCHAR(20),
    resolution_note  TEXT,
    resolved_at      TIMESTAMPTZ,
    resolved_by      VARCHAR(255),
    seen_at          TIMESTAMPTZ,
    seen_by          VARCHAR(255),
    created_at       TIMESTAMPTZ  NOT NULL,
    updated_at       TIMESTAMPTZ  NOT NULL,
    CONSTRAINT chk_parent_change_log_kind CHECK (kind IN ('EDIT', 'EMAIL_CHANGE_REQUEST', 'CONSENT', 'DOCUMENT')),
    CONSTRAINT chk_parent_change_log_actor CHECK (actor IN ('PARENT', 'ADMIN')),
    CONSTRAINT chk_parent_change_log_status CHECK (status IS NULL OR status IN ('PENDING', 'APPLIED', 'REJECTED'))
);

CREATE INDEX idx_parent_change_log_parent ON parent_change_log (parent_id, created_at);
CREATE INDEX idx_parent_change_log_unseen ON parent_change_log (created_at) WHERE seen_at IS NULL;
