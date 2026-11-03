-- A team's Caderno Tático, read and written whole: its chapters, each with princípios, a text and the
-- library moves it shows, in order. One per team, so one per season.
CREATE TABLE team_playbooks (
    id         UUID PRIMARY KEY,
    team_id    UUID        NOT NULL UNIQUE REFERENCES teams (id) ON DELETE CASCADE,
    content    JSONB       NOT NULL,
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version    BIGINT      NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
