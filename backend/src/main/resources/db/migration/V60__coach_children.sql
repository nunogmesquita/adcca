-- An athlete who is a coach's son or daughter. For reference only: it never changes billing, and it
-- covers a coach who is not the athlete's encarregado de educação.
CREATE TABLE coach_children (
    id UUID PRIMARY KEY,
    coach_id UUID NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (coach_id, athlete_id)
);

CREATE INDEX idx_coach_children_athlete ON coach_children(athlete_id);
