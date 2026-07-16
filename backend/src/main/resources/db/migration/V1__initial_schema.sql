-- Parents (Encarregados de Educação)
CREATE TABLE parents (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(9),
    nif VARCHAR(9),
    cc VARCHAR(12),
    relation VARCHAR(20) NOT NULL,
    whats_app_consent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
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
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Levels (escalões per sport)
CREATE TABLE levels (
    id UUID PRIMARY KEY,
    sport VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    group_key VARCHAR(50) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE (sport, name)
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
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Activities
CREATE TABLE activities (
    id UUID PRIMARY KEY,
    code VARCHAR(10) NOT NULL UNIQUE,
    sport VARCHAR(50) NOT NULL,
    level_id UUID NOT NULL REFERENCES levels(id),
    season VARCHAR(20) NOT NULL,
    schedule JSONB NOT NULL DEFAULT '[]',
    coach_id UUID REFERENCES coaches(id),
    price DECIMAL(10,2) NOT NULL,
    location VARCHAR(50) NOT NULL,
    program VARCHAR(20) NOT NULL DEFAULT 'REGULAR',
    birth_years INTEGER[] NOT NULL DEFAULT '{}',
    school_years VARCHAR[] NOT NULL DEFAULT '{}',
    start_date DATE,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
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
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Enrollments (one per sport+levelGroup per athlete)
CREATE TABLE enrollments (
    id UUID PRIMARY KEY,
    submission_id UUID NOT NULL REFERENCES enrollment_submissions(id),
    athlete_id UUID NOT NULL REFERENCES athletes(id),
    sport VARCHAR(50) NOT NULL,
    level_group VARCHAR(50) NOT NULL,
    activity_id UUID REFERENCES activities(id),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Payments
CREATE TABLE payments (
    id UUID PRIMARY KEY,
    enrollment_id UUID NOT NULL REFERENCES enrollments(id),
    reference_month VARCHAR(7) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    mb_reference VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Seasons
CREATE TABLE seasons (
    id UUID PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Indexes
CREATE INDEX idx_athletes_parent_id ON athletes(parent_id);
CREATE INDEX idx_levels_sport ON levels(sport);
CREATE INDEX idx_activities_season ON activities(season);
CREATE INDEX idx_activities_sport ON activities(sport);
CREATE INDEX idx_activities_program ON activities(program);
CREATE INDEX idx_activities_level_id ON activities(level_id);
CREATE INDEX idx_activities_code ON activities(code);
CREATE INDEX idx_enrollment_submissions_athlete_id ON enrollment_submissions(athlete_id);
CREATE INDEX idx_enrollment_submissions_parent_id ON enrollment_submissions(parent_id);
CREATE INDEX idx_enrollment_submissions_season ON enrollment_submissions(season);
CREATE INDEX idx_enrollments_submission_id ON enrollments(submission_id);
CREATE INDEX idx_enrollments_athlete_id ON enrollments(athlete_id);
CREATE INDEX idx_enrollments_activity_id ON enrollments(activity_id);
CREATE INDEX idx_payments_enrollment_id ON payments(enrollment_id);
CREATE INDEX idx_payments_status ON payments(status);
