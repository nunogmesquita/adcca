-- Staff ratings, never shown to families: each player on each princípio two or three times a
-- season, and the team at the end of each half of a game.
CREATE TABLE player_principle_ratings (
    id             UUID PRIMARY KEY,
    team_id        UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    athlete_id     UUID        NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    round          SMALLINT    NOT NULL CHECK (round BETWEEN 1 AND 3),
    principle_code VARCHAR(40) NOT NULL,
    rating         VARCHAR(8)  NOT NULL,
    rated_by       UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL,
    UNIQUE (team_id, athlete_id, round, principle_code)
);

CREATE TABLE game_half_ratings (
    id         UUID PRIMARY KEY,
    event_id   UUID        NOT NULL REFERENCES team_events (id) ON DELETE CASCADE,
    half       SMALLINT    NOT NULL CHECK (half IN (1, 2)),
    ratings    JSONB       NOT NULL DEFAULT '{}',
    rated_by   UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (event_id, half)
);
