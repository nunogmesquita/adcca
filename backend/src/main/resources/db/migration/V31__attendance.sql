-- Who came to a training session, with the optional effort score (Borg CR-10) and the optional
-- pre-training wellness check-in (Hooper). A trial child who is not a member is a name only.
CREATE TABLE session_attendance (
    id         UUID PRIMARY KEY,
    event_id   UUID         NOT NULL REFERENCES team_events (id) ON DELETE CASCADE,
    athlete_id UUID REFERENCES athletes (id) ON DELETE CASCADE,
    trial_name VARCHAR(100),
    guest      BOOLEAN      NOT NULL DEFAULT FALSE,
    status     VARCHAR(20)  NOT NULL,
    note       VARCHAR(500),
    rpe        SMALLINT CHECK (rpe BETWEEN 0 AND 10),
    sleep      SMALLINT CHECK (sleep BETWEEN 1 AND 7),
    fatigue    SMALLINT CHECK (fatigue BETWEEN 1 AND 7),
    stress     SMALLINT CHECK (stress BETWEEN 1 AND 7),
    soreness   SMALLINT CHECK (soreness BETWEEN 1 AND 7),
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL,
    CHECK (athlete_id IS NOT NULL OR trial_name IS NOT NULL)
);

CREATE UNIQUE INDEX uq_session_attendance_athlete ON session_attendance (event_id, athlete_id)
    WHERE athlete_id IS NOT NULL;
CREATE INDEX idx_session_attendance_athlete ON session_attendance (athlete_id);
