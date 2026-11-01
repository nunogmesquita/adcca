-- A week's plan: its objectives, picked from the block, and the notes on the games around it.
-- Replaces the WEEK notes, whose text becomes the week's first objective.
CREATE TABLE team_week_plans (
    id              UUID PRIMARY KEY,
    team_id         UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    week_start      DATE        NOT NULL,
    objectives      JSONB       NOT NULL DEFAULT '[]',
    last_game_notes TEXT,
    opponent_notes  TEXT,
    created_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL,
    UNIQUE (team_id, week_start)
);

INSERT INTO team_week_plans (id, team_id, week_start, objectives, created_at, updated_at)
SELECT id, team_id, to_date(period_key, 'IYYY-"W"IW'), jsonb_build_array(note), created_at, updated_at
FROM period_notes
WHERE kind = 'WEEK';

DELETE FROM period_notes WHERE kind = 'WEEK';

-- What a game asks of the day around it.
ALTER TABLE game_details
    ADD COLUMN travel        VARCHAR(160),
    ADD COLUMN trains_on_day BOOLEAN,
    ADD COLUMN meal          VARCHAR(160);
