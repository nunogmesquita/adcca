-- =============================================
-- SEASON-COACH ASSIGNMENT
-- Coaches are global entities; this join table records which coaches are
-- deliberately assigned to a given season (organizational only, no gating).
-- A coach may be assigned to multiple seasons; each (season, coach) pair is unique.
-- =============================================
CREATE TABLE season_coaches (
    season_id UUID NOT NULL REFERENCES seasons (id) ON DELETE CASCADE,
    coach_id  UUID NOT NULL REFERENCES coaches (id) ON DELETE CASCADE,
    PRIMARY KEY (season_id, coach_id)
);

CREATE INDEX idx_season_coaches_coach_id ON season_coaches (coach_id);
