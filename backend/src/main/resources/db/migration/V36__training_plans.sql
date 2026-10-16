-- A training session's plan, or a template (a plan without a session, with a name).
CREATE TABLE ut_plans (
    id            UUID PRIMARY KEY,
    event_id      UUID UNIQUE REFERENCES team_events (id) ON DELETE CASCADE,
    template_name VARCHAR(120),
    objectives    TEXT,
    material      TEXT,
    observations  TEXT,
    version       BIGINT      NOT NULL DEFAULT 0,
    created_by    UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by    UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL,
    CHECK ((event_id IS NULL) <> (template_name IS NULL))
);

-- An exercise of a plan is a copy; the library exercise it came from is remembered, not referenced.
CREATE TABLE ut_plan_exercises (
    id                 UUID PRIMARY KEY,
    plan_id            UUID        NOT NULL REFERENCES ut_plans (id) ON DELETE CASCADE,
    position           INTEGER     NOT NULL,
    source_exercise_id UUID,
    source_version     INTEGER,
    content            JSONB       NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL,
    updated_at         TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_ut_plan_exercises_plan ON ut_plan_exercises (plan_id, position);
