-- Days nobody trains: national holidays and school breaks for the whole club, plus days a single
-- team skips. Holidays are written once per season from the calendar and can then be edited.
CREATE TABLE season_blackouts (
    id         UUID PRIMARY KEY,
    season     VARCHAR(20)  NOT NULL,
    team_id    UUID REFERENCES teams (id) ON DELETE CASCADE,
    kind       VARCHAR(15)  NOT NULL,
    name       VARCHAR(100) NOT NULL,
    start_date DATE         NOT NULL,
    end_date   DATE         NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL,
    CHECK (end_date >= start_date)
);

CREATE INDEX idx_season_blackouts_season ON season_blackouts (season);
CREATE INDEX idx_season_blackouts_team ON season_blackouts (team_id);
