-- Teams: sub-division of an activity to group athletes
CREATE TABLE teams (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE (activity_id, name)
);

-- Join table: team ↔ athlete (many-to-many) with optional jersey number
CREATE TABLE team_athletes (
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    jersey_number INTEGER,
    PRIMARY KEY (team_id, athlete_id)
);

-- Indexes
CREATE INDEX idx_teams_activity_id ON teams(activity_id);
CREATE INDEX idx_teams_coach_id ON teams(coach_id);
CREATE INDEX idx_team_athletes_athlete_id ON team_athletes(athlete_id);
