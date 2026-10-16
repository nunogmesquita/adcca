-- The live game as an append-only log of events: the clock (kickoff, pause...), the lineup, and
-- everything that happens on court. The score, fouls, minutes and the rest are folded from it.
-- A device creates each event with its own id and sends it whenever it has a connection, so
-- sending it again changes nothing.
CREATE TABLE game_events (
    id             UUID PRIMARY KEY,
    event_id       UUID         NOT NULL REFERENCES team_events (id) ON DELETE CASCADE,
    half           SMALLINT     NOT NULL CHECK (half IN (1, 2)),
    second         INTEGER      NOT NULL CHECK (second >= 0),
    seq            BIGINT       NOT NULL,
    team           VARCHAR(4),
    type           VARCHAR(20)  NOT NULL,
    outcome        VARCHAR(20),
    athlete_id     UUID REFERENCES athletes (id) ON DELETE SET NULL,
    athlete_in_id  UUID REFERENCES athletes (id) ON DELETE SET NULL,
    recorded_at    TIMESTAMPTZ  NOT NULL,
    device_id      VARCHAR(60),
    created_by     UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_game_events_game ON game_events (event_id, half, second, seq);

-- Only one device records a game at a time; another coach or device takes over explicitly.
CREATE TABLE game_recording_locks (
    id           UUID PRIMARY KEY,
    event_id     UUID         NOT NULL UNIQUE REFERENCES team_events (id) ON DELETE CASCADE,
    coach_id     UUID         NOT NULL REFERENCES coaches (id) ON DELETE CASCADE,
    device_id    VARCHAR(60)  NOT NULL,
    taken_at     TIMESTAMPTZ  NOT NULL,
    last_seen_at TIMESTAMPTZ  NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL,
    updated_at   TIMESTAMPTZ  NOT NULL
);
