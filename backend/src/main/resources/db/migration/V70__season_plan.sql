-- A team's season on one sheet: when it competes, what it wants from the year, and the blocks
-- that give each stretch of weeks its working theme.
CREATE TABLE team_season_plans (
    id                UUID PRIMARY KEY,
    team_id           UUID        NOT NULL UNIQUE REFERENCES teams (id) ON DELETE CASCADE,
    competitive_start DATE,
    competitive_end   DATE,
    objectives        TEXT,
    questions         TEXT,
    created_at        TIMESTAMPTZ NOT NULL,
    updated_at        TIMESTAMPTZ NOT NULL,
    CHECK (competitive_end >= competitive_start)
);

CREATE TABLE training_blocks (
    id         UUID PRIMARY KEY,
    team_id    UUID         NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    name       VARCHAR(120) NOT NULL,
    starts_on  DATE         NOT NULL,
    ends_on    DATE         NOT NULL,
    principles JSONB        NOT NULL DEFAULT '[]',
    objectives JSONB        NOT NULL DEFAULT '[]',
    created_at TIMESTAMPTZ  NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL,
    CHECK (ends_on >= starts_on)
);

CREATE INDEX idx_training_blocks_team_start ON training_blocks (team_id, starts_on);
