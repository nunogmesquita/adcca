-- How hard each player found a game (Borg CR-10), asked after the final whistle.
CREATE TABLE game_efforts (
    event_id   UUID        NOT NULL REFERENCES team_events (id) ON DELETE CASCADE,
    athlete_id UUID        NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    rpe        SMALLINT    NOT NULL CHECK (rpe BETWEEN 0 AND 10),
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (event_id, athlete_id)
);

-- Links to a recording kept elsewhere (Google Drive), for a training, a game or an analysis session.
-- For a game the kickoff offset is the second of the video at which the match starts.
CREATE TABLE media_links (
    id                     UUID PRIMARY KEY,
    event_id               UUID         NOT NULL REFERENCES team_events (id) ON DELETE CASCADE,
    url                    VARCHAR(500) NOT NULL,
    label                  VARCHAR(120),
    kickoff_offset_seconds INTEGER CHECK (kickoff_offset_seconds >= 0),
    created_by             UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ  NOT NULL,
    updated_at             TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_media_links_event ON media_links (event_id);
