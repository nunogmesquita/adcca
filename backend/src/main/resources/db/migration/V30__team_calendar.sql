-- A team's calendar: the training period and settings of its season, its events (trainings,
-- games, meetings...) and the short "objectives" notes for a month or a week.
CREATE TABLE team_seasons (
    id               UUID PRIMARY KEY,
    team_id          UUID        NOT NULL UNIQUE REFERENCES teams (id) ON DELETE CASCADE,
    training_start   DATE        NOT NULL,
    training_end     DATE        NOT NULL,
    generated_at     TIMESTAMPTZ,
    wellness_enabled BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL,
    CHECK (training_end >= training_start)
);

CREATE TABLE team_events (
    id         UUID PRIMARY KEY,
    team_id    UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    type       VARCHAR(20) NOT NULL,
    title      VARCHAR(120),
    starts_at  TIMESTAMPTZ NOT NULL,
    ends_at    TIMESTAMPTZ NOT NULL,
    location   VARCHAR(255),
    notes      TEXT,
    created_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version    BIGINT      NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CHECK (ends_at > starts_at)
);

CREATE INDEX idx_team_events_team_start ON team_events (team_id, starts_at);

CREATE TABLE period_notes (
    id         UUID PRIMARY KEY,
    team_id    UUID         NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    kind       VARCHAR(5)   NOT NULL,
    period_key VARCHAR(10)  NOT NULL,
    note       VARCHAR(2000) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL,
    UNIQUE (team_id, kind, period_key)
);
