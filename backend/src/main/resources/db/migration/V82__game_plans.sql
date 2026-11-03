-- A game's plan: a note on the opponent and moves from the team's caderno, each with a note for this game.
-- From kickoff each move keeps a copy of its content, so a past game shows what was planned.
CREATE TABLE game_plans (
    id            UUID PRIMARY KEY,
    event_id      UUID        NOT NULL UNIQUE REFERENCES team_events (id) ON DELETE CASCADE,
    opponent_note TEXT,
    moves         JSONB       NOT NULL DEFAULT '[]',
    kicked_off    BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_by    UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version       BIGINT      NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL
);
