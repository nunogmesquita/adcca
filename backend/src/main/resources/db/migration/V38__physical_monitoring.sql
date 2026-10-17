-- Minutes a player was on court, so a game's load is effort times minutes played.
ALTER TABLE game_efforts ADD COLUMN minutes SMALLINT CHECK (minutes BETWEEN 0 AND 120);

-- Height and weight over time. The athlete record always shows the latest one.
CREATE TABLE athlete_measurements (
    id          UUID PRIMARY KEY,
    athlete_id  UUID        NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    kind        VARCHAR(10) NOT NULL CHECK (kind IN ('HEIGHT', 'WEIGHT')),
    value       INTEGER     NOT NULL CHECK (value > 0),
    measured_on DATE        NOT NULL,
    source      VARCHAR(12) NOT NULL CHECK (source IN ('ENROLLMENT', 'COACH')),
    created_by  UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_athlete_measurements ON athlete_measurements (athlete_id, kind, measured_on);

-- What a physical assessment can measure. The club-wide list is seeded and coaches can add to it.
CREATE TABLE metric_definitions (
    id               UUID PRIMARY KEY,
    code             VARCHAR(30) NOT NULL UNIQUE,
    name             VARCHAR(80) NOT NULL,
    unit             VARCHAR(20),
    higher_is_better BOOLEAN     NOT NULL,
    -- Weight and height are also recorded as measurements of the athlete.
    measurement_kind VARCHAR(10) CHECK (measurement_kind IN ('HEIGHT', 'WEIGHT')),
    builtin          BOOLEAN     NOT NULL DEFAULT FALSE,
    -- No foreign key: the list belongs to the club, not to the coach who added a metric.
    created_by       UUID,
    created_at       TIMESTAMPTZ NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL
);

INSERT INTO metric_definitions (id, code, name, unit, higher_is_better, measurement_kind, builtin, created_at, updated_at)
SELECT gen_random_uuid(), m.code, m.name, m.unit, m.higher, m.kind, TRUE, now(), now()
FROM (VALUES
    ('PESO', 'Peso', 'kg', FALSE, 'WEIGHT'),
    ('ALTURA', 'Altura', 'cm', FALSE, 'HEIGHT'),
    ('SPRINT_5', 'Sprint 5 m', 's', FALSE, NULL),
    ('SPRINT_10', 'Sprint 10 m', 's', FALSE, NULL),
    ('SPRINT_20', 'Sprint 20 m', 's', FALSE, NULL),
    ('CMJ', 'Salto vertical (CMJ)', 'cm', TRUE, NULL),
    ('SALTO_HORIZONTAL', 'Salto horizontal', 'cm', TRUE, NULL),
    ('T505', 'Teste 505', 's', FALSE, NULL),
    ('RSA_MELHOR', 'RSA 6x20 m, melhor', 's', FALSE, NULL),
    ('RSA_MEDIA', 'RSA 6x20 m, média', 's', FALSE, NULL),
    ('YOYO_IR1', 'Yo-Yo IR1', 'm', TRUE, NULL)
) AS m (code, name, unit, higher, kind);

-- A dated testing session of a team, with one value per athlete and metric.
CREATE TABLE assessments (
    id          UUID PRIMARY KEY,
    team_id     UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    assessed_on DATE        NOT NULL,
    title       VARCHAR(120),
    created_by  UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by  UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version     BIGINT      NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_assessments_team ON assessments (team_id, assessed_on);

CREATE TABLE assessment_values (
    assessment_id UUID           NOT NULL REFERENCES assessments (id) ON DELETE CASCADE,
    athlete_id    UUID           NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    metric_id     UUID           NOT NULL REFERENCES metric_definitions (id),
    value         NUMERIC(10, 2) NOT NULL,
    PRIMARY KEY (assessment_id, athlete_id, metric_id)
);

CREATE INDEX idx_assessment_values_athlete ON assessment_values (athlete_id);

-- An injury of an athlete, open until it ends. An athlete with an open injury is unavailable.
CREATE TABLE athlete_injuries (
    id              UUID PRIMARY KEY,
    athlete_id      UUID        NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    started_on      DATE        NOT NULL,
    ended_on        DATE,
    description     VARCHAR(500),
    expected_return DATE,
    notes           TEXT,
    created_by      UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by      UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL,
    CHECK (ended_on IS NULL OR ended_on >= started_on)
);

CREATE INDEX idx_athlete_injuries_athlete ON athlete_injuries (athlete_id, started_on);

-- The old per-team clinical status becomes injuries: injured and recovering athletes get an open one.
-- The table stays, unused, until the move is confirmed in production.
INSERT INTO athlete_injuries (id, athlete_id, started_on, description, expected_return, notes, created_at, updated_at)
SELECT gen_random_uuid(), s.athlete_id, COALESCE(s.updated_at, now())::date, s.injury_description,
       s.expected_return, s.notes, now(), now()
FROM athlete_clinical_status s
WHERE s.status IN ('INJURED', 'RECOVERING')
  AND NOT EXISTS (SELECT 1 FROM athlete_injuries i WHERE i.athlete_id = s.athlete_id AND i.ended_on IS NULL);
