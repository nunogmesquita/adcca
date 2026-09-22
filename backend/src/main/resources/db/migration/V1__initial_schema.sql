-- Parents (Encarregados de Educação)
CREATE TABLE parents (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(9),
    nif VARCHAR(9),
    cc VARCHAR(14),
    relation VARCHAR(20) NOT NULL,
    whatsapp_consent BOOLEAN NOT NULL DEFAULT FALSE,
    cc_validity DATE,
    deleted_at TIMESTAMPTZ,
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
    cc VARCHAR(14),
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
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Coaches
CREATE TABLE coaches (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    birth_date DATE,
    sports JSONB DEFAULT '[]',
    phone VARCHAR(9),
    email VARCHAR(255),
    nif VARCHAR(9),
    cc VARCHAR(14),
    monthly_payment NUMERIC(10, 2),
    cognito_sub VARCHAR(255) UNIQUE,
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
    whatsapp_group_link VARCHAR(500),
    max_athletes INTEGER,
    waitlist_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- News articles
CREATE TABLE news_articles (
    id UUID PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    summary VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    image_document_id UUID,
    external_link VARCHAR(500),
    visible BOOLEAN NOT NULL DEFAULT FALSE,
    published_at DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_news_articles_visible_published_at
    ON news_articles(visible, published_at DESC);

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

-- At most one non-cancelled enrollment per (athlete, activity) — capacity/duplicate backstop.
CREATE UNIQUE INDEX uq_enrollment_athlete_activity_active
    ON enrollments(athlete_id, activity_id)
    WHERE status <> 'CANCELLED';

-- Invoices (parent-level monthly aggregate)
CREATE TABLE invoices (
    id UUID PRIMARY KEY,
    parent_id UUID NOT NULL REFERENCES parents(id),
    reference_month VARCHAR(7) NOT NULL,
    gross_amount DECIMAL(10,2) NOT NULL,
    credit_applied DECIMAL(10,2) NOT NULL DEFAULT 0,
    net_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    pay_link_url VARCHAR(500),
    sent_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (parent_id, reference_month)
);

-- Invoice Line Items
CREATE TABLE invoice_line_items (
    id UUID PRIMARY KEY,
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    enrollment_id UUID REFERENCES enrollments(id),
    equipment_order_id UUID,
    ferias_desportivas_enrollment_id UUID,
    colonia_enrollment_id UUID,
    description VARCHAR(500) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    type VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

-- Ifthenpay Transactions
CREATE TABLE ifthenpay_transactions (
    id UUID PRIMARY KEY,
    invoice_id UUID NOT NULL REFERENCES invoices(id),
    order_id VARCHAR(100) NOT NULL,
    transaction_id VARCHAR(100),
    pay_link_url VARCHAR(500),
    method_used VARCHAR(30),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Fee Suspensions
CREATE TABLE fee_suspensions (
    id UUID PRIMARY KEY,
    parent_id UUID REFERENCES parents(id),
    athlete_id UUID REFERENCES athletes(id),
    enrollment_id UUID REFERENCES enrollments(id),
    start_date DATE NOT NULL,
    end_date DATE,
    reason VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fee_suspension_one_target CHECK (
        (parent_id IS NOT NULL AND athlete_id IS NULL AND enrollment_id IS NULL) OR
        (parent_id IS NULL AND athlete_id IS NOT NULL AND enrollment_id IS NULL) OR
        (parent_id IS NULL AND athlete_id IS NULL AND enrollment_id IS NOT NULL)
    )
);

-- Parent Credits
CREATE TABLE parent_credits (
    id UUID PRIMARY KEY,
    parent_id UUID NOT NULL REFERENCES parents(id),
    amount DECIMAL(10,2) NOT NULL,
    remaining DECIMAL(10,2) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    applied_invoice_id UUID REFERENCES invoices(id),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL
);

-- Férias Desportivas Editions
CREATE TABLE ferias_desportivas_editions (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    season VARCHAR(20) NOT NULL,
    observations TEXT,
    max_capacity INTEGER,
    waitlist_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    is_open BOOLEAN NOT NULL DEFAULT TRUE,
    price_per_day_athlete DECIMAL(10,2),
    price_per_day_non_athlete DECIMAL(10,2),
    price_per_week_athlete DECIMAL(10,2),
    price_per_week_non_athlete DECIMAL(10,2),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Férias Desportivas Daily Programs (one row per day in the edition)
CREATE TABLE ferias_desportivas_daily_programs (
    id UUID PRIMARY KEY,
    edition_id UUID NOT NULL REFERENCES ferias_desportivas_editions(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    program_name VARCHAR(255),
    UNIQUE (edition_id, date)
);

-- Férias Desportivas Price Tiers (legacy — kept for backward compatibility with older enrollments)
CREATE TABLE ferias_desportivas_price_tiers (
    id UUID PRIMARY KEY,
    edition_id UUID NOT NULL REFERENCES ferias_desportivas_editions(id) ON DELETE CASCADE,
    label VARCHAR(100) NOT NULL,
    price_athlete DECIMAL(10,2) NOT NULL,
    price_non_athlete DECIMAL(10,2) NOT NULL,
    unit VARCHAR(20) NOT NULL
);

-- Férias Desportivas Enrollments
CREATE TABLE ferias_desportivas_enrollments (
    id UUID PRIMARY KEY,
    edition_id UUID NOT NULL REFERENCES ferias_desportivas_editions(id),
    athlete_id UUID REFERENCES athletes(id),
    parent_id UUID NOT NULL REFERENCES parents(id),
    child_name VARCHAR(255) NOT NULL,
    child_birth_date DATE NOT NULL,
    is_adcca_athlete BOOLEAN NOT NULL DEFAULT FALSE,
    selected_tiers JSONB NOT NULL DEFAULT '[]',
    selected_days JSONB NOT NULL DEFAULT '[]',
    total_amount DECIMAL(10,2) NOT NULL,
    billing_month VARCHAR(7) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    waitlisted BOOLEAN NOT NULL DEFAULT FALSE,
    observations TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Colónia Editions
CREATE TABLE colonia_editions (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    season VARCHAR(20) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    max_capacity INTEGER,
    waitlist_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    observations TEXT,
    is_open BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Colónia Enrollments
CREATE TABLE colonia_enrollments (
    id UUID PRIMARY KEY,
    edition_id UUID NOT NULL REFERENCES colonia_editions(id),
    athlete_id UUID REFERENCES athletes(id),
    parent_id UUID NOT NULL REFERENCES parents(id),
    child_name VARCHAR(255) NOT NULL,
    child_birth_date DATE NOT NULL,
    school_year VARCHAR(50),
    amount DECIMAL(10,2) NOT NULL,
    billing_month VARCHAR(7) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    waitlisted BOOLEAN NOT NULL DEFAULT FALSE,
    observations TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Equipment Items (fixed catalog)
CREATE TABLE equipment_items (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    sport VARCHAR(50),
    level VARCHAR(50),
    price DECIMAL(10,2) NOT NULL,
    is_kit_item BOOLEAN NOT NULL DEFAULT FALSE,
    kit_group VARCHAR(100),
    sort_order INTEGER NOT NULL DEFAULT 0,
    image_url VARCHAR(255),
    available_sizes VARCHAR[] DEFAULT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Equipment Orders
CREATE TABLE equipment_orders (
    id UUID PRIMARY KEY,
    athlete_id UUID REFERENCES athletes(id),
    parent_id UUID REFERENCES parents(id),
    coach_id UUID REFERENCES coaches(id),
    recipient_name VARCHAR(255),
    items JSONB NOT NULL DEFAULT '[]',
    total_amount DECIMAL(10,2) NOT NULL,
    billing_month VARCHAR(7) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'NOT_INVOICED',
    override_amount DECIMAL(10,2) DEFAULT NULL,
    override_reason VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Equipment Kit Groups (discounted kit prices)
CREATE TABLE equipment_kit_groups (
    name VARCHAR(100) PRIMARY KEY,
    price DECIMAL(10,2) NOT NULL,
    sport VARCHAR(50)
);

-- Email Templates
CREATE TABLE email_templates (
    id UUID PRIMARY KEY,
    template_key VARCHAR(50) NOT NULL UNIQUE,
    subject VARCHAR(255) NOT NULL,
    body_html TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Seasons
CREATE TABLE seasons (
    id UUID PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    google_calendar_id VARCHAR(255),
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
    google_calendar_id VARCHAR(255),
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
    birthday_email_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    revoke_calendar_on_cancel BOOLEAN NOT NULL DEFAULT FALSE,
    schedules_info_items JSONB NOT NULL DEFAULT '[]',
    CONSTRAINT single_row CHECK (id = 1)
);

INSERT INTO association_settings (id, schedules_info_items) VALUES (
    1,
    '["Adapt. Meio Aquático — Bebés: Obrigatória a presença de um adulto na piscina."]'
);

CREATE TABLE google_calendar_editors (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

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

-- Join table: team ↔ coach (many-to-many)
CREATE TABLE team_coaches (
    team_id  UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    coach_id UUID NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
    PRIMARY KEY (team_id, coach_id)
);

-- Athlete Clinical Status (managed by coaches per team)
CREATE TABLE athlete_clinical_status (
    id UUID PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    injury_description VARCHAR(500),
    expected_return DATE,
    notes TEXT,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (team_id, athlete_id)
);

-- Team Competitions / Standings (manually managed by coaches)
CREATE TABLE team_competitions (
    id UUID PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    season VARCHAR(20) NOT NULL,
    competition_name VARCHAR(255) NOT NULL,
    serie INTEGER,
    position INTEGER,
    points INTEGER DEFAULT 0,
    games_played INTEGER DEFAULT 0,
    wins INTEGER DEFAULT 0,
    draws INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    goals_for INTEGER DEFAULT 0,
    goals_against INTEGER DEFAULT 0,
    next_opponents JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (team_id, season)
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
-- Invoice indexes
CREATE INDEX idx_invoices_parent_id ON invoices(parent_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_reference_month ON invoices(reference_month);
CREATE INDEX idx_invoice_line_items_invoice_id ON invoice_line_items(invoice_id);

-- Ifthenpay indexes
CREATE INDEX idx_ifthenpay_transactions_invoice_id ON ifthenpay_transactions(invoice_id);
CREATE INDEX idx_ifthenpay_transactions_order_id ON ifthenpay_transactions(order_id);

-- Fee suspension indexes
CREATE INDEX idx_fee_suspensions_parent_id ON fee_suspensions(parent_id);
CREATE INDEX idx_fee_suspensions_athlete_id ON fee_suspensions(athlete_id);
CREATE INDEX idx_fee_suspensions_enrollment_id ON fee_suspensions(enrollment_id);

-- Parent credits indexes
CREATE INDEX idx_parent_credits_parent_id ON parent_credits(parent_id);
CREATE INDEX idx_parent_credits_remaining ON parent_credits(parent_id) WHERE remaining > 0;

-- Férias Desportivas indexes
CREATE INDEX idx_ferias_desportivas_enrollments_edition_id ON ferias_desportivas_enrollments(edition_id);
CREATE INDEX idx_ferias_desportivas_enrollments_parent_id ON ferias_desportivas_enrollments(parent_id);
CREATE INDEX idx_ferias_desportivas_daily_programs_edition_id ON ferias_desportivas_daily_programs(edition_id);

-- Colónia indexes
CREATE INDEX idx_colonia_enrollments_edition_id ON colonia_enrollments(edition_id);

-- Equipment indexes
CREATE INDEX idx_equipment_orders_parent_id ON equipment_orders(parent_id);
CREATE INDEX idx_equipment_orders_billing_month ON equipment_orders(billing_month);
CREATE INDEX idx_equipment_orders_coach_id ON equipment_orders(coach_id);
CREATE INDEX idx_teams_activity_id ON teams(activity_id);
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
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX uq_documents_non_news_image_slot
    ON documents(entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE');

CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);

-- Deferred FK constraints for invoice_line_items
ALTER TABLE invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_equipment_order
    FOREIGN KEY (equipment_order_id) REFERENCES equipment_orders(id);

ALTER TABLE invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_ferias_desportivas_enrollment
    FOREIGN KEY (ferias_desportivas_enrollment_id) REFERENCES ferias_desportivas_enrollments(id);

ALTER TABLE invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_colonia_enrollment
    FOREIGN KEY (colonia_enrollment_id) REFERENCES colonia_enrollments(id);

-- Seed email templates
INSERT INTO email_templates (id, template_key, subject, body_html, updated_at) VALUES
    ('00000000-0000-0000-0000-000000000001', 'PAYMENT_NOTIFICATION',
     'ADCCA - Pagamento mensal {{month}}',
     '<h2>Olá {{parent_name}},</h2><p>Segue o resumo do pagamento referente ao mês de <strong>{{month}}</strong>:</p>{{line_items_table}}<p><strong>Total: {{net_amount}} EUR</strong></p>{{#credit_applied}}<p>Crédito aplicado: -{{credit_applied}} EUR</p>{{/credit_applied}}<p><a href="{{pay_link}}">Efetuar pagamento</a></p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000002', 'PAYMENT_RECEIPT',
     'ADCCA - Confirmação de pagamento {{month}}',
     '<h2>Olá {{parent_name}},</h2><p>Confirmamos a receção do pagamento referente ao mês de <strong>{{month}}</strong>.</p><p><strong>Valor pago: {{net_amount}} EUR</strong></p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000003', 'ENROLLMENT_CONFIRMATION',
     'ADCCA - Confirmação de inscrição',
     '<h2>Olá {{parent_name}},</h2><p>A inscrição de <strong>{{athlete_name}}</strong> foi registada com sucesso para a época <strong>{{season}}</strong>.</p><h3>Atividades inscritas:</h3>{{activities_list}}<p>Receberá em breve as informações de pagamento.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000004', 'COLONIA_ENROLLMENT_CONFIRMATION',
     'ADCCA - Confirmação de inscrição nas Colónias',
     '<h2>Olá {{parent_name}},</h2><p>A inscrição de <strong>{{child_name}}</strong> nas Colónias de Férias foi registada com sucesso.</p><h3>Detalhes:</h3><ul><li><strong>Edição:</strong> {{edition_name}}</li><li><strong>Datas:</strong> {{dates}}</li></ul><p>O pagamento será incluído na próxima fatura mensal.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000005', 'FERIAS_ENROLLMENT_CONFIRMATION',
     'ADCCA - Confirmação de inscrição nas Férias Desportivas',
     '<h2>Olá {{parent_name}},</h2><p>A inscrição de <strong>{{child_name}}</strong> nas Férias Desportivas foi registada com sucesso.</p><h3>Detalhes:</h3><ul><li><strong>Edição:</strong> {{edition_name}}</li><li><strong>Dias selecionados:</strong> {{days_list}}</li><li><strong>Valor total:</strong> {{total_amount}} EUR</li></ul><p>O pagamento será incluído na próxima fatura mensal.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000006', 'EQUIPMENT_ORDER_CONFIRMATION',
     'ADCCA - Confirmação de encomenda de equipamentos',
     '<h2>Olá {{parent_name}},</h2><p>A encomenda de equipamentos para <strong>{{athlete_name}}</strong> foi registada com sucesso.</p><h3>Artigos encomendados:</h3>{{items_list}}<p>O pagamento será incluído na próxima fatura mensal.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000007', 'BIRTHDAY_CONGRATULATIONS',
     'ADCCA - Feliz aniversário, {{athlete_name}}!',
     '<h2>Olá {{parent_name}},</h2><p>Hoje é um dia especial: <strong>{{athlete_name}}</strong> faz <strong>{{athlete_age}} anos</strong>!</p><p>Desejamos-lhe um dia muito feliz, cheio de alegria e boas celebrações.</p><p>Parabéns,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000008', 'ENROLLMENT_WAITLIST_OPENING',
     'ADCCA - Vaga disponível para {{athlete_name}}',
     '<h2>Olá {{parent_name}},</h2><p>Abriu uma vaga na atividade <strong>{{activity}}</strong> para a época <strong>{{season}}</strong> e <strong>{{athlete_name}}</strong> passou da lista de espera para inscrito.</p><p>A inscrição está agora confirmada. Receberá em breve as informações de pagamento.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW()),
    ('00000000-0000-0000-0000-000000000009', 'ENROLLMENT_CHANGES',
     'ADCCA - Alteração de inscrição de {{athlete_name}}',
     '<h2>Olá {{parent_name}},</h2><p>Registámos alterações às atividades de <strong>{{athlete_name}}</strong> na época <strong>{{season}}</strong>.</p><h3>Atividades adicionadas:</h3>{{added_list}}<h3>Atividades removidas:</h3>{{removed_list}}<p>Obrigado,<br/>ADCCA</p>',
     NOW());

-- Seed equipment items (fixed catalog)
INSERT INTO equipment_items (id, name, category, sport, level, price, is_kit_item, kit_group, sort_order, image_url, available_sizes) VALUES
    -- Futsal kits
    ('10000000-0000-0000-0000-000000000001', 'T-shirt de jogo (azul)', 'Kit', 'Futsal', NULL, 25.00, TRUE, 'Futsal', 1, '/images/equipments/t-shirt_azul_futsal.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000002', 'T-shirt de jogo (bordeaux)', 'Kit', 'Futsal', NULL, 25.00, TRUE, 'Futsal', 2, '/images/equipments/t-shirt_bordeaux_futsal.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000003', 'Calções de jogo', 'Kit', 'Futsal', NULL, 15.00, TRUE, 'Futsal', 3, '/images/equipments/calcoes_jogo.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000004', 'Meias azuis', 'Kit', 'Futsal', NULL, 8.00, TRUE, 'Futsal', 4, '/images/equipments/meias_azuis.jpg', '{"4-6 (23-26)","8-10 (27-30)","10-12 (31-34)","12-14 (35-38)","14-S (39-42)","Adulto (43-46)"}'),
    ('10000000-0000-0000-0000-000000000005', 'Meias brancas', 'Kit', 'Futsal', NULL, 8.00, TRUE, 'Futsal', 5, '/images/equipments/meias_brancas.jpg', '{"4-6 (23-26)","8-10 (27-30)","10-12 (31-34)","12-14 (35-38)","14-S (39-42)","Adulto (43-46)"}'),
    -- Voleibol kits
    ('10000000-0000-0000-0000-000000000006', 'T-shirt de jogo (azul)', 'Kit', 'Voleibol', NULL, 25.00, TRUE, 'Voleibol', 6, '/images/equipments/t-shirt_azul_voleibol.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000007', 'T-shirt de jogo (bordeaux)', 'Kit', 'Voleibol', NULL, 25.00, TRUE, 'Voleibol', 7, '/images/equipments/t-shirt_jogo_voleibola.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000008', 'Calções de voleibol', 'Kit', 'Voleibol', NULL, 15.00, TRUE, 'Voleibol', 8, '/images/equipments/calcoes_voleibol.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    -- General extras
    ('10000000-0000-0000-0000-000000000010', 'T-shirt treino', 'Extra', NULL, NULL, 15.00, FALSE, NULL, 10, '/images/equipments/t-shirt_treino.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000011', 'T-shirt treino voleibol', 'Extra', NULL, NULL, 15.00, FALSE, NULL, 11, '/images/equipments/t-shirt_treino_voleibol.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000012', 'T-shirt saída', 'Extra', NULL, NULL, 15.00, FALSE, NULL, 12, '/images/equipments/t-shirt_saida.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000013', '2ª T-shirt de jogo', 'Extra', NULL, NULL, 25.00, FALSE, NULL, 13, '/images/equipments/2_t-shirt_jogo.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000014', '2º Calções de jogo', 'Extra', NULL, NULL, 15.00, FALSE, NULL, 14, '/images/equipments/2_calcoes_jogo.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000015', 'Calções saída', 'Extra', NULL, NULL, 12.00, FALSE, NULL, 15, '/images/equipments/calcoes_saida.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000016', 'Calças fato de treino', 'Extra', NULL, NULL, 25.00, FALSE, NULL, 16, '/images/equipments/calcas_fato_treino.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000017', 'Sweat com capuz', 'Extra', NULL, NULL, 30.00, FALSE, NULL, 17, '/images/equipments/sweat_capuz.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000018', 'Blusão', 'Extra', NULL, NULL, 35.00, FALSE, NULL, 18, '/images/equipments/blusao.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000019', 'Camisola térmica azul', 'Extra', NULL, NULL, 20.00, FALSE, NULL, 19, '/images/equipments/camisola_termica_azul.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000020', 'Camisola térmica bordeaux', 'Extra', NULL, NULL, 20.00, FALSE, NULL, 20, '/images/equipments/camisola_termica_bordeaux.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000021', 'Camisola térmica branca', 'Extra', NULL, NULL, 20.00, FALSE, NULL, 21, '/images/equipments/camisola_termica_branca.jpg', '{4,6,8,10,12,14,S,M,L,XL}'),
    ('10000000-0000-0000-0000-000000000022', 'Mochila grande', 'Extra', NULL, NULL, 25.00, FALSE, NULL, 22, '/images/equipments/mochila_grande.png', NULL),
    ('10000000-0000-0000-0000-000000000023', 'Mochila pequena', 'Extra', NULL, NULL, 18.00, FALSE, NULL, 23, '/images/equipments/mochila_pequena.jpg', NULL);

-- ShedLock (distributed scheduler lock)
CREATE TABLE shedlock (
    name VARCHAR(64) NOT NULL PRIMARY KEY,
    lock_until TIMESTAMPTZ NOT NULL,
    locked_at TIMESTAMPTZ NOT NULL,
    locked_by VARCHAR(255) NOT NULL
);

-- Seed kit group prices
INSERT INTO equipment_kit_groups (name, price) VALUES
    ('Futsal', 70.00),
    ('Voleibol', 55.00);

-- Financial Categories (custom revenue/cost types independent of activities)
CREATE TABLE financial_categories (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('REVENUE', 'COST')),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (name, type)
);

-- Seed default financial categories
INSERT INTO financial_categories (id, name, type, is_default, created_at, updated_at) VALUES
    ('20000000-0000-0000-0000-000000000001', 'Aluguer de pavilhão', 'REVENUE', TRUE, NOW(), NOW()),
    ('20000000-0000-0000-0000-000000000002', 'Festas de aniversário', 'REVENUE', TRUE, NOW(), NOW()),
    ('20000000-0000-0000-0000-000000000003', 'Manutenção', 'COST', TRUE, NOW(), NOW()),
    ('20000000-0000-0000-0000-000000000004', 'Material', 'COST', TRUE, NOW(), NOW()),
    ('20000000-0000-0000-0000-000000000005', 'Honorários', 'COST', TRUE, NOW(), NOW());

-- Financial Entries (manual/recurring revenues and costs)
CREATE TABLE financial_entries (
    id UUID PRIMARY KEY,
    category_id UUID NOT NULL REFERENCES financial_categories(id),
    description VARCHAR(500) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    date DATE NOT NULL,
    is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
    recurrence_end DATE,
    parent_entry_id UUID REFERENCES financial_entries(id) ON DELETE SET NULL,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Financial entries indexes
CREATE INDEX idx_financial_entries_category_id ON financial_entries(category_id);
CREATE INDEX idx_financial_entries_date ON financial_entries(date);
CREATE INDEX idx_financial_entries_parent_entry_id ON financial_entries(parent_entry_id);
CREATE INDEX idx_financial_entries_coach_id ON financial_entries(coach_id);
CREATE INDEX idx_financial_entries_recurring ON financial_entries(is_recurring) WHERE is_recurring = TRUE;
