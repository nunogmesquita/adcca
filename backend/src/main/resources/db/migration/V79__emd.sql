-- The exame médico-desportivo: only its expiry and whether the athlete is fit, nothing medical.
CREATE TABLE athlete_emd (
    id         UUID PRIMARY KEY,
    athlete_id UUID        NOT NULL UNIQUE REFERENCES athletes (id) ON DELETE CASCADE,
    expires_on DATE        NOT NULL,
    fit        BOOLEAN     NOT NULL,
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
