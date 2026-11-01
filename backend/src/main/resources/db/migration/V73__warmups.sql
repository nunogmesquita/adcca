-- A team's pre-match warm-up, Campo and Guarda-redes, read and written whole. A row with an
-- event_id is one game's own version; the team's keeps event_id null.
CREATE TABLE team_warmups (
    id         UUID PRIMARY KEY,
    team_id    UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    event_id   UUID REFERENCES team_events (id) ON DELETE CASCADE,
    content    JSONB       NOT NULL,
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version    BIGINT      NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX uq_team_warmups_team ON team_warmups (team_id) WHERE event_id IS NULL;
CREATE UNIQUE INDEX uq_team_warmups_event ON team_warmups (event_id) WHERE event_id IS NOT NULL;
