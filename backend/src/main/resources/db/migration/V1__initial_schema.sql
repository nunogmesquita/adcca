-- Parents
CREATE TABLE parents (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    nif VARCHAR(20),
    temp_password BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Children
CREATE TABLE children (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    birth_year INTEGER NOT NULL,
    school_year VARCHAR(50),
    parent_id UUID NOT NULL REFERENCES parents(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Levels (escalões per sport)
CREATE TABLE levels (
    id UUID PRIMARY KEY,
    sport VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE (sport, name)
);

-- Activities
CREATE TABLE activities (
    id UUID PRIMARY KEY,
    sport VARCHAR(50) NOT NULL,
    level_id UUID NOT NULL REFERENCES levels(id),
    season VARCHAR(20) NOT NULL,
    schedule JSONB NOT NULL DEFAULT '[]',
    coach VARCHAR(255),
    price VARCHAR(50) NOT NULL,
    location VARCHAR(50) NOT NULL,
    program VARCHAR(20) NOT NULL DEFAULT 'REGULAR',
    birth_years INTEGER[] NOT NULL DEFAULT '{}',
    school_years VARCHAR[] NOT NULL DEFAULT '{}',
    start_date TIMESTAMP WITH TIME ZONE,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Enrollments
CREATE TABLE enrollments (
    id UUID PRIMARY KEY,
    child_id UUID NOT NULL REFERENCES children(id),
    activity_id UUID NOT NULL REFERENCES activities(id),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    enrolled_at TIMESTAMP WITH TIME ZONE NOT NULL,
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

-- Indexes
CREATE INDEX idx_children_parent_id ON children(parent_id);
CREATE INDEX idx_levels_sport ON levels(sport);
CREATE INDEX idx_activities_season ON activities(season);
CREATE INDEX idx_activities_sport ON activities(sport);
CREATE INDEX idx_activities_program ON activities(program);
CREATE INDEX idx_activities_level_id ON activities(level_id);
CREATE INDEX idx_enrollments_child_id ON enrollments(child_id);
CREATE INDEX idx_enrollments_activity_id ON enrollments(activity_id);
CREATE INDEX idx_payments_enrollment_id ON payments(enrollment_id);
CREATE INDEX idx_payments_status ON payments(status);
