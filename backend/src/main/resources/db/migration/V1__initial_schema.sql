-- Parents (Encarregados de Educação)
CREATE TABLE parents (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(9),
    nif VARCHAR(9),
    cc VARCHAR(12),
    relation VARCHAR(20) NOT NULL,
    whatsapp_consent BOOLEAN NOT NULL DEFAULT FALSE,
    cc_validity DATE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Athletes
CREATE TABLE athletes (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    birth_date DATE NOT NULL,
    gender VARCHAR(1) NOT NULL,
    school_year VARCHAR(50),
    nif VARCHAR(9),
    cc VARCHAR(12),
    cc_validity DATE,
    niss VARCHAR(11),
    health_number VARCHAR(9),
    address VARCHAR(255),
    zip_code VARCHAR(10),
    city VARCHAR(100),
    phone VARCHAR(9),
    height INTEGER,
    weight INTEGER,
    is_caldinhas_student BOOLEAN NOT NULL DEFAULT FALSE,
    parent_id UUID NOT NULL REFERENCES parents(id),
    fee_override_amount NUMERIC(10, 2),
    fee_override_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Coaches
CREATE TABLE coaches (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    birth_date DATE,
    specialities JSONB DEFAULT '[]',
    phone VARCHAR(9),
    email VARCHAR(255),
    nif VARCHAR(9),
    cc VARCHAR(12),
    monthly_payment NUMERIC(10, 2),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Activities
CREATE TABLE activities (
    id UUID PRIMARY KEY,
    sport VARCHAR(50) NOT NULL,
    level VARCHAR(50) NOT NULL,
    season VARCHAR(20) NOT NULL,
    schedule JSONB NOT NULL DEFAULT '[]',
    coach_id UUID REFERENCES coaches(id),
    price DECIMAL(10,2) NOT NULL,
    location VARCHAR(50) NOT NULL,
    program VARCHAR(50) NOT NULL DEFAULT 'Regular',
    birth_years INTEGER[] NOT NULL DEFAULT '{}',
    school_years VARCHAR[] NOT NULL DEFAULT '{}',
    start_date DATE,
    note TEXT,
    insurance_fee DECIMAL(10,2),
    annual_enrollment_fee DECIMAL(10,2),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Enrollment Submissions (groups enrollments from a single form)
CREATE TABLE enrollment_submissions (
    id UUID PRIMARY KEY,
    athlete_id UUID NOT NULL REFERENCES athletes(id),
    parent_id UUID NOT NULL REFERENCES parents(id),
    season VARCHAR(20) NOT NULL,
    has_sibling BOOLEAN NOT NULL DEFAULT FALSE,
    is_coach_child BOOLEAN NOT NULL DEFAULT FALSE,
    consent_cancel BOOLEAN NOT NULL,
    consent_data BOOLEAN NOT NULL,
    consent_image BOOLEAN,
    observations TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Enrollments (one per activity per athlete)
CREATE TABLE enrollments (
    id UUID PRIMARY KEY,
    submission_id UUID NOT NULL REFERENCES enrollment_submissions(id),
    athlete_id UUID NOT NULL REFERENCES athletes(id),
    activity_id UUID NOT NULL REFERENCES activities(id),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    fee_override_amount NUMERIC(10, 2),
    fee_override_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Payments
CREATE TABLE payments (
    id UUID PRIMARY KEY,
    enrollment_id UUID NOT NULL REFERENCES enrollments(id),
    reference_month VARCHAR(7) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    mb_reference VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Seasons
CREATE TABLE seasons (
    id UUID PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE sports (
    sport VARCHAR(50) PRIMARY KEY
);

INSERT INTO sports (sport) VALUES
    ('Futsal'),
    ('Voleibol'),
    ('Xadrez'),
    ('Dança Criativa'),
    ('Ginástica'),
    ('Adaptação ao Meio Aquático'),
    ('Patinagem'),
    ('Ténis'),
    ('Karaté');

CREATE TABLE locations (
    location VARCHAR(50) PRIMARY KEY
);

INSERT INTO locations (location) VALUES
    ('Pavilhão'),
    ('Ginásio Pequeno'),
    ('Campo da Rampa'),
    ('Bosque'),
    ('Sala ADCCA'),
    ('Sala Xadrez'),
    ('Piscina das Termas');

CREATE TABLE programs (
    program VARCHAR(50) PRIMARY KEY
);

INSERT INTO programs (program) VALUES
    ('Regular'),
    ('Hoopi');

-- Teams: subdivision of an activity to group athletes
CREATE TABLE teams (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    schedule JSONB DEFAULT NULL,
    activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (activity_id, name)
);

CREATE TABLE association_settings (
    id              BIGINT PRIMARY KEY DEFAULT 1,
    sibling_discount        NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    multi_activity_discount NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    coach_child_discount    NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    payment_day_of_month    INTEGER      NOT NULL DEFAULT 8,
    sibling_multi_activity_cumulative  BOOLEAN NOT NULL DEFAULT FALSE,
    sibling_coach_child_cumulative      BOOLEAN NOT NULL DEFAULT FALSE,
    multi_activity_coach_child_cumulative BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT single_row CHECK (id = 1)
);

INSERT INTO association_settings (id) VALUES (1);

CREATE TABLE athlete_siblings (
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    sibling_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    PRIMARY KEY (athlete_id, sibling_id),
    CHECK (athlete_id <> sibling_id)
);

-- Join table: team ↔ athlete (many-to-many) with optional jersey number
CREATE TABLE team_athletes (
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    jersey_number INTEGER,
    PRIMARY KEY (team_id, athlete_id)
);

-- Indexes
CREATE INDEX idx_athletes_parent_id ON athletes(parent_id);
CREATE INDEX idx_activities_season ON activities(season);
CREATE INDEX idx_activities_sport ON activities(sport);
CREATE INDEX idx_activities_program ON activities(program);
CREATE INDEX idx_activities_level ON activities(level);
CREATE INDEX idx_enrollment_submissions_athlete_id ON enrollment_submissions(athlete_id);
CREATE INDEX idx_enrollment_submissions_parent_id ON enrollment_submissions(parent_id);
CREATE INDEX idx_enrollment_submissions_season ON enrollment_submissions(season);
CREATE INDEX idx_enrollments_submission_id ON enrollments(submission_id);
CREATE INDEX idx_enrollments_athlete_id ON enrollments(athlete_id);
CREATE INDEX idx_enrollments_activity_id ON enrollments(activity_id);
CREATE INDEX idx_payments_enrollment_id ON payments(enrollment_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_teams_activity_id ON teams(activity_id);
CREATE INDEX idx_teams_coach_id ON teams(coach_id);
CREATE INDEX idx_team_athletes_athlete_id ON team_athletes(athlete_id);
CREATE INDEX idx_athlete_siblings_athlete_id ON athlete_siblings(athlete_id);
CREATE INDEX idx_athlete_siblings_sibling_id ON athlete_siblings(sibling_id);

-- Documents (file uploads for athletes, parents, coaches)
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    entity_type VARCHAR(10) NOT NULL,
    entity_id UUID NOT NULL,
    doc_type VARCHAR(20) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT,
    s3_key VARCHAR(500) NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    uploaded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (entity_type, entity_id, doc_type)
);

CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);
