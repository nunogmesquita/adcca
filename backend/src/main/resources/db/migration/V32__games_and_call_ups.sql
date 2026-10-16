-- A game is a calendar event of type GAME with its own details, entered by hand (a later sync
-- from zerozero fills external_source/external_id). The call-up lists who is called for it.
CREATE TABLE game_details (
    id               UUID PRIMARY KEY,
    event_id         UUID         NOT NULL UNIQUE REFERENCES team_events (id) ON DELETE CASCADE,
    home_away        VARCHAR(4)   NOT NULL,
    opponent         VARCHAR(120) NOT NULL,
    competition      VARCHAR(120),
    official         BOOLEAN      NOT NULL DEFAULT TRUE,
    serie            VARCHAR(30),
    round            VARCHAR(30),
    venue            VARCHAR(160),
    half_minutes     INTEGER      NOT NULL DEFAULT 25 CHECK (half_minutes IN (20, 25, 30)),
    analysis_mode    VARCHAR(10)  NOT NULL DEFAULT 'SIMPLE',
    record_players   BOOLEAN      NOT NULL DEFAULT TRUE,
    goals_for        INTEGER CHECK (goals_for >= 0),
    goals_against    INTEGER CHECK (goals_against >= 0),
    extra_time_for     INTEGER CHECK (extra_time_for >= 0),
    extra_time_against INTEGER CHECK (extra_time_against >= 0),
    penalties_for      INTEGER CHECK (penalties_for >= 0),
    penalties_against  INTEGER CHECK (penalties_against >= 0),
    external_source  VARCHAR(30),
    external_id      VARCHAR(60),
    created_at       TIMESTAMPTZ  NOT NULL,
    updated_at       TIMESTAMPTZ  NOT NULL
);

CREATE TABLE call_ups (
    id            UUID PRIMARY KEY,
    event_id      UUID        NOT NULL UNIQUE REFERENCES team_events (id) ON DELETE CASCADE,
    max_players   INTEGER     NOT NULL DEFAULT 14 CHECK (max_players > 0),
    meeting_time  TIMESTAMPTZ,
    meeting_place VARCHAR(160),
    kit           VARCHAR(120),
    notes         VARCHAR(1000),
    updated_by    UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version       BIGINT      NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE call_up_players (
    call_up_id UUID    NOT NULL REFERENCES call_ups (id) ON DELETE CASCADE,
    athlete_id UUID    NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    guest      BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (call_up_id, athlete_id)
);

-- A game can carry its own version of "Funções de jogo" (event_id set); the team's own
-- document keeps event_id null.
ALTER TABLE function_docs ADD COLUMN event_id UUID REFERENCES team_events (id) ON DELETE CASCADE;
ALTER TABLE function_docs DROP CONSTRAINT function_docs_team_id_kind_key;
CREATE UNIQUE INDEX uq_function_docs_team ON function_docs (team_id, kind) WHERE event_id IS NULL;
CREATE UNIQUE INDEX uq_function_docs_event ON function_docs (event_id, kind) WHERE event_id IS NOT NULL;
