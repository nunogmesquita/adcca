-- Squashed baseline of the former V1..V87 (2026-11-07). Schema plus reference data.
-- Production was recreated from this file; older history lives in git.
--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15 (Debian 16.15-1.pgdg13+2)
-- Dumped by pg_dump version 16.15 (Debian 16.15-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: unaccent; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;


--
-- Name: athlete_name_key(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.athlete_name_key(normalized text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT CASE
        WHEN normalized IS NULL THEN NULL
        ELSE split_part(normalized, ' ', 1) || '::' || regexp_replace(normalized, '^.* ', '')
    END;
$$;


--
-- Name: athlete_normalize_id(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.athlete_normalize_id(raw text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT NULLIF(upper(regexp_replace(coalesce(raw, ''), '[^A-Za-z0-9]', '', 'g')), '');
$$;


--
-- Name: athlete_normalize_name(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.athlete_normalize_name(raw text) RETURNS text
    LANGUAGE sql
    AS $$
    SELECT NULLIF(
        lower(regexp_replace(trim(unaccent(coalesce(raw, ''))), '\s+', ' ', 'g')),
        ''
    );
$$;


--
-- Name: athlete_set_normalized_name(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.athlete_set_normalized_name() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.normalized_name := athlete_normalize_name(NEW.name);
    NEW.name_key := athlete_name_key(NEW.normalized_name);
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activities (
    id uuid NOT NULL,
    sport character varying(50) NOT NULL,
    level character varying(50) NOT NULL,
    season character varying(20) NOT NULL,
    schedule jsonb DEFAULT '[]'::jsonb NOT NULL,
    coach_id uuid,
    price numeric(10,2) NOT NULL,
    location character varying(50) NOT NULL,
    program character varying(50) DEFAULT 'Regular'::character varying NOT NULL,
    birth_years integer[] DEFAULT '{}'::integer[] NOT NULL,
    school_years character varying[] DEFAULT '{}'::character varying[] NOT NULL,
    start_date date,
    note text,
    insurance_fee numeric(10,2),
    annual_enrollment_fee numeric(10,2),
    whatsapp_group_link character varying(500),
    max_athletes integer,
    waitlist_enabled boolean DEFAULT false NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    kit_name character varying(100)
);


--
-- Name: assessment_values; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assessment_values (
    assessment_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    metric_id uuid NOT NULL,
    value numeric(10,2) NOT NULL
);


--
-- Name: assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assessments (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    assessed_on date NOT NULL,
    title character varying(120),
    created_by uuid,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    test_window character varying(12),
    retest_of uuid,
    protocol jsonb,
    CONSTRAINT assessments_test_window_check CHECK (((test_window)::text = ANY ((ARRAY['PRE_SEASON'::character varying, 'MID_SEASON'::character varying, 'END_SEASON'::character varying])::text[])))
);


--
-- Name: association_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.association_settings (
    id bigint DEFAULT 1 NOT NULL,
    sibling_discount numeric(5,2) DEFAULT 10.00 NOT NULL,
    multi_activity_discount numeric(5,2) DEFAULT 10.00 NOT NULL,
    coach_child_discount numeric(5,2) DEFAULT 10.00 NOT NULL,
    payment_day_of_month integer DEFAULT 8 NOT NULL,
    sibling_multi_activity_cumulative boolean DEFAULT false NOT NULL,
    sibling_coach_child_cumulative boolean DEFAULT false NOT NULL,
    multi_activity_coach_child_cumulative boolean DEFAULT false NOT NULL,
    birthday_email_enabled boolean DEFAULT false NOT NULL,
    schedules_info_items jsonb DEFAULT '[]'::jsonb NOT NULL,
    receipt_number_start integer DEFAULT 1 NOT NULL,
    payment_reminder_day_of_month integer DEFAULT 20 NOT NULL,
    payment_due_days integer DEFAULT 8 NOT NULL,
    payment_grace_days integer DEFAULT 30 NOT NULL,
    payment_reminder_interval_days integer DEFAULT 15 NOT NULL,
    CONSTRAINT single_row CHECK ((id = 1))
);


--
-- Name: athlete_emd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_emd (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    expires_on date NOT NULL,
    fit boolean NOT NULL,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: athlete_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_events (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    type character varying(30) NOT NULL,
    reason character varying(40),
    actor character varying(255) NOT NULL,
    details jsonb,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT chk_athlete_events_type CHECK (((type)::text = ANY ((ARRAY['ARCHIVED'::character varying, 'RESTORED'::character varying, 'PARENT_CHANGED'::character varying, 'ANONYMIZED'::character varying, 'HARD_DELETED'::character varying])::text[])))
);


--
-- Name: athlete_injuries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_injuries (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    started_on date NOT NULL,
    ended_on date,
    description character varying(500),
    expected_return date,
    notes text,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    body_part character varying(12),
    kind character varying(12),
    mechanism character varying(12),
    action character varying(12),
    occurred_in character varying(10),
    match_minute smallint,
    diagnosed_by character varying(8),
    parent_notified boolean DEFAULT false NOT NULL,
    stage smallint DEFAULT 0 NOT NULL,
    modifications jsonb DEFAULT '[]'::jsonb NOT NULL,
    minute_cap smallint,
    gate_tests jsonb DEFAULT '[]'::jsonb NOT NULL,
    clearance_name character varying(120),
    clearance_role character varying(12),
    clearance_date date,
    clearance_document_id uuid,
    CONSTRAINT athlete_injuries_check CHECK (((ended_on IS NULL) OR (ended_on >= started_on))),
    CONSTRAINT athlete_injuries_match_minute_check CHECK (((match_minute >= 0) AND (match_minute <= 80))),
    CONSTRAINT athlete_injuries_minute_cap_check CHECK (((minute_cap >= 1) AND (minute_cap <= 120))),
    CONSTRAINT athlete_injuries_stage_check CHECK (((stage >= 0) AND (stage <= 7)))
);


--
-- Name: athlete_measurements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_measurements (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    kind character varying(10) NOT NULL,
    value numeric(5,1) NOT NULL,
    measured_on date NOT NULL,
    source character varying(12) NOT NULL,
    created_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT athlete_measurements_kind_check CHECK (((kind)::text = ANY ((ARRAY['HEIGHT'::character varying, 'WEIGHT'::character varying])::text[]))),
    CONSTRAINT athlete_measurements_source_check CHECK (((source)::text = ANY ((ARRAY['ENROLLMENT'::character varying, 'COACH'::character varying])::text[]))),
    CONSTRAINT athlete_measurements_value_check CHECK ((value > (0)::numeric))
);


--
-- Name: athlete_parent_heights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_parent_heights (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    father_height numeric(4,1),
    mother_height numeric(4,1),
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT athlete_parent_heights_father_height_check CHECK ((father_height > (0)::numeric)),
    CONSTRAINT athlete_parent_heights_mother_height_check CHECK ((mother_height > (0)::numeric))
);


--
-- Name: athlete_siblings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_siblings (
    athlete_id uuid NOT NULL,
    sibling_id uuid NOT NULL,
    CONSTRAINT athlete_siblings_check CHECK ((athlete_id <> sibling_id))
);


--
-- Name: athletes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athletes (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    birth_date date NOT NULL,
    gender character varying(1) NOT NULL,
    school_year character varying(50),
    nif character varying(9),
    cc character varying(14),
    cc_validity date,
    address character varying(255),
    zip_code character varying(10),
    city character varying(100),
    phone character varying(9),
    height integer,
    weight integer,
    is_caldinhas_student boolean DEFAULT false NOT NULL,
    parent_id uuid NOT NULL,
    fee_override_amount numeric(10,2),
    fee_override_note character varying(500),
    deleted_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    normalized_name character varying(255),
    name_key character varying(255),
    cc_renewal_requested_at timestamp with time zone,
    archived_reason character varying(40),
    anonymized_at timestamp with time zone,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: call_up_players; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.call_up_players (
    call_up_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    guest boolean DEFAULT false NOT NULL
);


--
-- Name: call_ups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.call_ups (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    max_players integer DEFAULT 14 NOT NULL,
    meeting_time timestamp with time zone,
    meeting_place character varying(160),
    kit character varying(120),
    notes character varying(1000),
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT call_ups_max_players_check CHECK ((max_players > 0))
);


--
-- Name: coach_child_claim; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_child_claim (
    id uuid NOT NULL,
    parent_id uuid NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT chk_coach_child_claim_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'DISMISSED'::character varying])::text[])))
);


--
-- Name: coach_children; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_children (
    id uuid NOT NULL,
    coach_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: coach_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_resources (
    id uuid NOT NULL,
    title character varying(200) NOT NULL,
    category character varying(20) NOT NULL,
    kind character varying(10) NOT NULL,
    source character varying(160),
    url character varying(2000),
    document_id uuid,
    author_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT coach_resources_category_check CHECK (((category)::text = ANY ((ARRAY['TRAINING'::character varying, 'GOALKEEPER'::character varying, 'PHYSICAL'::character varying, 'HEALTH'::character varying, 'REGULATIONS'::character varying])::text[]))),
    CONSTRAINT coach_resources_check CHECK (
CASE kind
    WHEN 'PDF'::text THEN ((document_id IS NOT NULL) AND (url IS NULL))
    ELSE ((url IS NOT NULL) AND (document_id IS NULL))
END),
    CONSTRAINT coach_resources_kind_check CHECK (((kind)::text = ANY ((ARRAY['LINK'::character varying, 'VIDEO'::character varying, 'PDF'::character varying])::text[])))
);


--
-- Name: coach_staff_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_staff_roles (
    coach_id uuid NOT NULL,
    role character varying(30) NOT NULL,
    label character varying(60)
);


--
-- Name: coaches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coaches (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    birth_date date,
    sports jsonb DEFAULT '[]'::jsonb,
    phone character varying(9),
    email character varying(255),
    nif character varying(9),
    cc character varying(14),
    monthly_payment numeric(10,2),
    cognito_sub character varying(255),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    kind character varying(10) DEFAULT 'COACH'::character varying NOT NULL,
    active boolean DEFAULT true NOT NULL,
    cc_validity date,
    invited_at timestamp with time zone,
    activated_at timestamp with time zone,
    profile_completed_at timestamp with time zone,
    tptd_number character varying(30),
    uefa_grade character varying(10),
    full_name character varying(255) NOT NULL,
    iban character varying(25),
    tptd_grade character varying(10),
    tptd_validity date,
    address character varying(255),
    postal_code character varying(8),
    city character varying(100),
    profession character varying(100),
    security_manager boolean DEFAULT false NOT NULL
);


--
-- Name: colonias_editions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.colonias_editions (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    season character varying(20) NOT NULL,
    price numeric(10,2) NOT NULL,
    max_capacity integer,
    waitlist_enabled boolean DEFAULT false NOT NULL,
    observations text,
    is_open boolean DEFAULT true NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: colonias_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.colonias_enrollments (
    id uuid NOT NULL,
    edition_id uuid NOT NULL,
    athlete_id uuid,
    parent_id uuid NOT NULL,
    child_name character varying(255) NOT NULL,
    child_birth_date date NOT NULL,
    school_year character varying(50),
    amount numeric(10,2) NOT NULL,
    billing_month character varying(7) NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    waitlisted boolean DEFAULT false NOT NULL,
    observations text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documents (
    id uuid NOT NULL,
    entity_type character varying(20) NOT NULL,
    entity_id uuid NOT NULL,
    doc_type character varying(20) NOT NULL,
    file_name character varying(255) NOT NULL,
    content_type character varying(100) NOT NULL,
    file_size bigint,
    s3_key character varying(500) NOT NULL,
    status character varying(10) DEFAULT 'PENDING'::character varying NOT NULL,
    uploaded_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: duplicate_review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.duplicate_review (
    id uuid NOT NULL,
    new_athlete_id uuid NOT NULL,
    matched_athlete_id uuid NOT NULL,
    pair_key character varying(73) NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    match_type character varying(20) DEFAULT 'NEAR_MISS'::character varying NOT NULL,
    CONSTRAINT chk_duplicate_review_distinct CHECK ((new_athlete_id <> matched_athlete_id)),
    CONSTRAINT chk_duplicate_review_match_type CHECK (((match_type)::text = ANY ((ARRAY['CONFIDENT'::character varying, 'NEAR_MISS'::character varying])::text[]))),
    CONSTRAINT chk_duplicate_review_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'RESOLVED'::character varying, 'DISMISSED'::character varying])::text[])))
);


--
-- Name: enrollment_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollment_submissions (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    parent_id uuid NOT NULL,
    season character varying(20) NOT NULL,
    consent_cancel boolean NOT NULL,
    consent_data boolean NOT NULL,
    consent_image boolean,
    observations text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    consent_physical boolean,
    consent_physical_at timestamp with time zone,
    consent_physical_by character varying(255),
    consent_physical_wording character varying(20),
    consent_parent_heights boolean,
    consent_parent_heights_at timestamp with time zone,
    consent_parent_heights_by character varying(255),
    consent_parent_heights_wording character varying(20),
    snapshot jsonb
);


--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollments (
    id uuid NOT NULL,
    submission_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    activity_id uuid NOT NULL,
    status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    fee_override_amount numeric(10,2),
    fee_override_note character varying(500),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    effective_start_date date NOT NULL,
    join_month_fee_percentage integer,
    cancelled_at timestamp with time zone,
    billing_settled_at timestamp with time zone,
    replaced_by_enrollment_id uuid,
    CONSTRAINT chk_join_month_fee_percentage CHECK (((join_month_fee_percentage IS NULL) OR ((join_month_fee_percentage >= 0) AND (join_month_fee_percentage <= 100))))
);


--
-- Name: equipment_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipment_items (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    category character varying(50) NOT NULL,
    sport character varying(50),
    level character varying(50),
    price numeric(10,2) NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    available_sizes character varying[],
    active boolean DEFAULT true NOT NULL,
    image_document_id uuid
);


--
-- Name: equipment_kit_groups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipment_kit_groups (
    name character varying(100) NOT NULL,
    price numeric(10,2) NOT NULL
);


--
-- Name: equipment_kit_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipment_kit_items (
    kit_name character varying(100) NOT NULL,
    item_id uuid NOT NULL
);


--
-- Name: equipment_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipment_orders (
    id uuid NOT NULL,
    athlete_id uuid,
    parent_id uuid,
    coach_id uuid,
    recipient_name character varying(255),
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    total_amount numeric(10,2) NOT NULL,
    billing_month character varying(7) NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    payment_status character varying(20) DEFAULT 'NOT_INVOICED'::character varying NOT NULL,
    override_amount numeric(10,2) DEFAULT NULL::numeric,
    override_reason character varying(255) DEFAULT NULL::character varying,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    pickup_email_sent_at timestamp with time zone,
    kits jsonb DEFAULT '[]'::jsonb NOT NULL
);


--
-- Name: exercise_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercise_versions (
    id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    version_no integer NOT NULL,
    content jsonb NOT NULL,
    author_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exercises (
    id uuid NOT NULL,
    name character varying(160) NOT NULL,
    part character varying(10) NOT NULL,
    form character varying(160),
    space character varying(160),
    players integer,
    constraints_text text,
    objectives text,
    description text,
    duration_minutes integer,
    repetitions integer,
    rest_seconds integer,
    diagram_document_id uuid,
    current_version integer DEFAULT 1 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT exercises_duration_minutes_check CHECK (((duration_minutes >= 0) AND (duration_minutes <= 300))),
    CONSTRAINT exercises_part_check CHECK (((part)::text = ANY ((ARRAY['INITIAL'::character varying, 'MAIN'::character varying, 'FINAL'::character varying])::text[]))),
    CONSTRAINT exercises_players_check CHECK (((players >= 0) AND (players <= 40))),
    CONSTRAINT exercises_repetitions_check CHECK (((repetitions >= 1) AND (repetitions <= 99))),
    CONSTRAINT exercises_rest_seconds_check CHECK (((rest_seconds >= 0) AND (rest_seconds <= 3600)))
);


--
-- Name: fee_suspensions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fee_suspensions (
    id uuid NOT NULL,
    parent_id uuid,
    athlete_id uuid,
    enrollment_id uuid,
    start_date date NOT NULL,
    end_date date,
    reason character varying(500) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT fee_suspension_one_target CHECK ((((parent_id IS NOT NULL) AND (athlete_id IS NULL) AND (enrollment_id IS NULL)) OR ((parent_id IS NULL) AND (athlete_id IS NOT NULL) AND (enrollment_id IS NULL)) OR ((parent_id IS NULL) AND (athlete_id IS NULL) AND (enrollment_id IS NOT NULL))))
);


--
-- Name: ferias_desportivas_daily_programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ferias_desportivas_daily_programs (
    id uuid NOT NULL,
    edition_id uuid NOT NULL,
    date date NOT NULL,
    program_name character varying(255)
);


--
-- Name: ferias_desportivas_editions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ferias_desportivas_editions (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    type character varying(20) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    season character varying(20) NOT NULL,
    observations text,
    max_capacity integer,
    waitlist_enabled boolean DEFAULT false NOT NULL,
    is_open boolean DEFAULT true NOT NULL,
    price_per_day_athlete numeric(10,2),
    price_per_day_non_athlete numeric(10,2),
    price_per_week_athlete numeric(10,2),
    price_per_week_non_athlete numeric(10,2),
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: ferias_desportivas_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ferias_desportivas_enrollments (
    id uuid NOT NULL,
    edition_id uuid NOT NULL,
    athlete_id uuid,
    parent_id uuid NOT NULL,
    child_name character varying(255) NOT NULL,
    child_birth_date date NOT NULL,
    is_adcca_athlete boolean DEFAULT false NOT NULL,
    selected_tiers jsonb DEFAULT '[]'::jsonb NOT NULL,
    selected_days jsonb DEFAULT '[]'::jsonb NOT NULL,
    total_amount numeric(10,2) NOT NULL,
    billing_month character varying(7) NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    waitlisted boolean DEFAULT false NOT NULL,
    observations text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: ferias_desportivas_price_tiers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ferias_desportivas_price_tiers (
    id uuid NOT NULL,
    edition_id uuid NOT NULL,
    label character varying(100) NOT NULL,
    price_athlete numeric(10,2) NOT NULL,
    price_non_athlete numeric(10,2) NOT NULL,
    unit character varying(20) NOT NULL
);


--
-- Name: financial_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.financial_categories (
    id uuid NOT NULL,
    name character varying(100) NOT NULL,
    type character varying(10) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    system_key character varying(30),
    CONSTRAINT financial_categories_type_check CHECK (((type)::text = ANY ((ARRAY['REVENUE'::character varying, 'COST'::character varying])::text[])))
);


--
-- Name: financial_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.financial_entries (
    id uuid NOT NULL,
    category_id uuid NOT NULL,
    description character varying(500) NOT NULL,
    amount numeric(10,2) NOT NULL,
    date date NOT NULL,
    is_recurring boolean DEFAULT false NOT NULL,
    recurrence_end date,
    parent_entry_id uuid,
    coach_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: function_docs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.function_docs (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    kind character varying(10) NOT NULL,
    content jsonb NOT NULL,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    event_id uuid
);


--
-- Name: game_details; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_details (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    home_away character varying(4) NOT NULL,
    opponent character varying(120) NOT NULL,
    competition character varying(120),
    official boolean DEFAULT true NOT NULL,
    serie character varying(30),
    round character varying(30),
    venue character varying(160),
    half_minutes integer DEFAULT 25 NOT NULL,
    analysis_mode character varying(10) DEFAULT 'SIMPLE'::character varying NOT NULL,
    record_players boolean DEFAULT true NOT NULL,
    goals_for integer,
    goals_against integer,
    extra_time_for integer,
    extra_time_against integer,
    penalties_for integer,
    penalties_against integer,
    external_source character varying(30),
    external_id character varying(60),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    travel character varying(160),
    trains_on_day boolean,
    meal character varying(160),
    planned_tactic character varying(20),
    CONSTRAINT game_details_extra_time_against_check CHECK ((extra_time_against >= 0)),
    CONSTRAINT game_details_extra_time_for_check CHECK ((extra_time_for >= 0)),
    CONSTRAINT game_details_goals_against_check CHECK ((goals_against >= 0)),
    CONSTRAINT game_details_goals_for_check CHECK ((goals_for >= 0)),
    CONSTRAINT game_details_half_minutes_check CHECK ((half_minutes = ANY (ARRAY[20, 25, 30]))),
    CONSTRAINT game_details_penalties_against_check CHECK ((penalties_against >= 0)),
    CONSTRAINT game_details_penalties_for_check CHECK ((penalties_for >= 0))
);


--
-- Name: game_efforts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_efforts (
    event_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    rpe smallint NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone NOT NULL,
    minutes smallint,
    CONSTRAINT game_efforts_minutes_check CHECK (((minutes >= 0) AND (minutes <= 120))),
    CONSTRAINT game_efforts_rpe_check CHECK (((rpe >= 0) AND (rpe <= 10)))
);


--
-- Name: game_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_events (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    half smallint NOT NULL,
    second integer NOT NULL,
    seq bigint NOT NULL,
    team character varying(4),
    type character varying(20) NOT NULL,
    outcome character varying(20),
    athlete_id uuid,
    athlete_in_id uuid,
    recorded_at timestamp with time zone NOT NULL,
    device_id character varying(60),
    created_by uuid,
    created_at timestamp with time zone NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT game_events_half_check CHECK ((half = ANY (ARRAY[1, 2]))),
    CONSTRAINT game_events_second_check CHECK ((second >= 0))
);


--
-- Name: game_half_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_half_ratings (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    half smallint NOT NULL,
    ratings jsonb DEFAULT '{}'::jsonb NOT NULL,
    rated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT game_half_ratings_half_check CHECK ((half = ANY (ARRAY[1, 2])))
);


--
-- Name: game_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_plans (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    opponent_note text,
    moves jsonb DEFAULT '[]'::jsonb NOT NULL,
    kicked_off boolean DEFAULT false NOT NULL,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: game_recording_locks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_recording_locks (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    device_id character varying(60) NOT NULL,
    taken_at timestamp with time zone NOT NULL,
    last_seen_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: ifthenpay_order_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ifthenpay_order_seq
    START WITH 100000
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ifthenpay_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ifthenpay_transactions (
    id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    order_id character varying(100) NOT NULL,
    transaction_id character varying(100),
    pay_link_url character varying(500),
    method_used character varying(30),
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    method character varying(20) NOT NULL,
    amount numeric(10,2) NOT NULL,
    entity character varying(10),
    reference character varying(20),
    request_id character varying(100),
    pin_code character varying(30),
    expires_at timestamp with time zone,
    paid_at timestamp with time zone
);


--
-- Name: injury_stage_changes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.injury_stage_changes (
    id uuid NOT NULL,
    injury_id uuid NOT NULL,
    stage smallint NOT NULL,
    changed_on date NOT NULL,
    changed_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT injury_stage_changes_stage_check CHECK (((stage >= 0) AND (stage <= 7)))
);


--
-- Name: invoice_line_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_line_items (
    id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    enrollment_id uuid,
    equipment_order_id uuid,
    ferias_desportivas_enrollment_id uuid,
    colonias_enrollment_id uuid,
    description character varying(500) NOT NULL,
    amount numeric(10,2) NOT NULL,
    type character varying(30) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    vat_rate numeric(5,2) DEFAULT 0 NOT NULL,
    discount numeric(10,2) DEFAULT 0 NOT NULL
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id uuid NOT NULL,
    parent_id uuid NOT NULL,
    reference_month character varying(7) NOT NULL,
    gross_amount numeric(10,2) NOT NULL,
    credit_applied numeric(10,2) DEFAULT 0 NOT NULL,
    net_amount numeric(10,2) NOT NULL,
    status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    pay_link_url character varying(500),
    sent_at timestamp with time zone,
    paid_at timestamp with time zone,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    off_cycle boolean DEFAULT false NOT NULL,
    receipt_number character varying(20),
    receipt_year integer,
    receipt_sequence integer,
    due_date date,
    last_reminder_at timestamp with time zone,
    payment_note_number character varying(20),
    payment_note_year integer,
    payment_note_sequence integer
);


--
-- Name: locations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.locations (
    location character varying(50) NOT NULL
);


--
-- Name: media_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.media_links (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    url character varying(500) NOT NULL,
    label character varying(120),
    kickoff_offset_seconds integer,
    created_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT media_links_kickoff_offset_seconds_check CHECK ((kickoff_offset_seconds >= 0))
);


--
-- Name: metric_definitions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.metric_definitions (
    id uuid NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(80) NOT NULL,
    unit character varying(20),
    higher_is_better boolean NOT NULL,
    measurement_kind character varying(10),
    builtin boolean DEFAULT false NOT NULL,
    created_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT metric_definitions_measurement_kind_check CHECK (((measurement_kind)::text = ANY ((ARRAY['HEIGHT'::character varying, 'WEIGHT'::character varying])::text[])))
);


--
-- Name: news_articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.news_articles (
    id uuid NOT NULL,
    title character varying(200) NOT NULL,
    summary character varying(500) NOT NULL,
    body text NOT NULL,
    image_document_id uuid,
    external_link character varying(500),
    visible boolean DEFAULT false NOT NULL,
    published_at date NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: otp_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_challenges (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    code_hash character varying(100) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    consumed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: otp_failures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_failures (
    email character varying(255) NOT NULL,
    failures integer DEFAULT 0 NOT NULL,
    window_start timestamp with time zone NOT NULL,
    locked_until timestamp with time zone
);


--
-- Name: parent_change_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parent_change_log (
    id uuid NOT NULL,
    parent_id uuid NOT NULL,
    athlete_id uuid,
    kind character varying(30) NOT NULL,
    actor character varying(20) NOT NULL,
    changes jsonb DEFAULT '[]'::jsonb NOT NULL,
    out_of_age_group boolean DEFAULT false NOT NULL,
    requested_email character varying(255),
    note text,
    status character varying(20),
    resolution_note text,
    resolved_at timestamp with time zone,
    resolved_by character varying(255),
    seen_at timestamp with time zone,
    seen_by character varying(255),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT chk_parent_change_log_actor CHECK (((actor)::text = ANY ((ARRAY['PARENT'::character varying, 'ADMIN'::character varying])::text[]))),
    CONSTRAINT chk_parent_change_log_kind CHECK (((kind)::text = ANY ((ARRAY['EDIT'::character varying, 'EMAIL_CHANGE_REQUEST'::character varying, 'CONSENT'::character varying, 'DOCUMENT'::character varying])::text[]))),
    CONSTRAINT chk_parent_change_log_status CHECK (((status IS NULL) OR ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPLIED'::character varying, 'REJECTED'::character varying])::text[]))))
);


--
-- Name: parent_credits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parent_credits (
    id uuid NOT NULL,
    parent_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    remaining numeric(10,2) NOT NULL,
    reason character varying(500) NOT NULL,
    applied_invoice_id uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL
);


--
-- Name: parents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parents (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(9),
    nif character varying(9),
    cc character varying(14),
    relation character varying(20) NOT NULL,
    whatsapp_consent boolean DEFAULT false NOT NULL,
    cc_validity date,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    address character varying(255),
    postal_code character varying(20),
    city character varying(120),
    coach_child_discount boolean DEFAULT false NOT NULL,
    anonymized_at timestamp with time zone,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: payment_note_number_counter; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_note_number_counter (
    year integer NOT NULL,
    last_number integer NOT NULL
);


--
-- Name: period_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.period_notes (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    kind character varying(5) NOT NULL,
    period_key character varying(10) NOT NULL,
    note character varying(2000) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: player_principle_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.player_principle_ratings (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    round smallint NOT NULL,
    principle_code character varying(40) NOT NULL,
    rating character varying(8) NOT NULL,
    rated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT player_principle_ratings_round_check CHECK (((round >= 1) AND (round <= 3)))
);


--
-- Name: programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programs (
    program character varying(50) NOT NULL
);


--
-- Name: receipt_number_counter; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receipt_number_counter (
    year integer NOT NULL,
    last_number integer NOT NULL
);


--
-- Name: referencial_actions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referencial_actions (
    code character varying(40) NOT NULL,
    name character varying(100) NOT NULL,
    "grouping" character varying(40) NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT referencial_actions_grouping_check CHECK ((("grouping")::text = ANY ((ARRAY['INDIVIDUAL_OFFENSIVE'::character varying, 'INDIVIDUAL_DEFENSIVE'::character varying, 'COLLECTIVE_OFFENSIVE'::character varying, 'COLLECTIVE_DEFENSIVE'::character varying, 'COLLECTIVE_COMPLEX'::character varying, 'GOALKEEPER'::character varying])::text[])))
);


--
-- Name: referencial_fundamentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referencial_fundamentos (
    code character varying(40) NOT NULL,
    name character varying(100) NOT NULL,
    detail character varying(150),
    side character varying(10) NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT referencial_fundamentos_side_check CHECK (((side)::text = ANY ((ARRAY['OFFENSIVE'::character varying, 'DEFENSIVE'::character varying])::text[])))
);


--
-- Name: referencial_moments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referencial_moments (
    code character varying(40) NOT NULL,
    name character varying(100) NOT NULL,
    "position" integer NOT NULL
);


--
-- Name: referencial_principle_fundamentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referencial_principle_fundamentos (
    principle_code character varying(40) NOT NULL,
    fundamento_code character varying(40) NOT NULL
);


--
-- Name: referencial_principles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referencial_principles (
    code character varying(40) NOT NULL,
    name character varying(100) NOT NULL,
    side character varying(10) NOT NULL,
    nivel character varying(20) NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT referencial_principles_nivel_check CHECK (((nivel)::text = ANY ((ARRAY['BASICO'::character varying, 'ELEMENTAR'::character varying, 'INTERMEDIARIO'::character varying, 'ESPECIALIZACAO'::character varying])::text[]))),
    CONSTRAINT referencial_principles_side_check CHECK (((side)::text = ANY ((ARRAY['OFFENSIVE'::character varying, 'DEFENSIVE'::character varying])::text[])))
);


--
-- Name: season_blackouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.season_blackouts (
    id uuid NOT NULL,
    season character varying(20) NOT NULL,
    team_id uuid,
    kind character varying(15) NOT NULL,
    name character varying(100) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT season_blackouts_check CHECK ((end_date >= start_date))
);


--
-- Name: seasons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.seasons (
    id uuid NOT NULL,
    name character varying(20) NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: session_attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_attendance (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    athlete_id uuid,
    trial_name character varying(100),
    guest boolean DEFAULT false NOT NULL,
    status character varying(20) NOT NULL,
    note character varying(500),
    rpe smallint,
    sleep smallint,
    fatigue smallint,
    stress smallint,
    soreness smallint,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    minutes integer,
    CONSTRAINT session_attendance_check CHECK (((athlete_id IS NOT NULL) OR (trial_name IS NOT NULL))),
    CONSTRAINT session_attendance_fatigue_check CHECK (((fatigue >= 1) AND (fatigue <= 7))),
    CONSTRAINT session_attendance_minutes_check CHECK ((minutes >= 0)),
    CONSTRAINT session_attendance_rpe_check CHECK (((rpe >= 0) AND (rpe <= 10))),
    CONSTRAINT session_attendance_sleep_check CHECK (((sleep >= 1) AND (sleep <= 7))),
    CONSTRAINT session_attendance_soreness_check CHECK (((soreness >= 1) AND (soreness <= 7))),
    CONSTRAINT session_attendance_stress_check CHECK (((stress >= 1) AND (stress <= 7)))
);


--
-- Name: shedlock; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shedlock (
    name character varying(64) NOT NULL,
    lock_until timestamp with time zone NOT NULL,
    locked_at timestamp with time zone NOT NULL,
    locked_by character varying(255) NOT NULL
);


--
-- Name: sports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sports (
    sport character varying(50) NOT NULL
);


--
-- Name: tactical_move_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tactical_move_versions (
    id uuid NOT NULL,
    move_id uuid NOT NULL,
    version_no integer NOT NULL,
    content jsonb NOT NULL,
    author_id uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: tactical_moves; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tactical_moves (
    id uuid NOT NULL,
    title character varying(120) NOT NULL,
    moment_code character varying(40) NOT NULL,
    tactic character varying(20),
    key_points jsonb DEFAULT '[]'::jsonb NOT NULL,
    frames jsonb DEFAULT '[]'::jsonb NOT NULL,
    principles jsonb DEFAULT '[]'::jsonb NOT NULL,
    exercise_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    image_document_id uuid,
    forked_from_id uuid,
    current_version integer DEFAULT 1 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: team_athletes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_athletes (
    team_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    jersey_number integer,
    "position" character varying(10)
);


--
-- Name: team_coaches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_coaches (
    team_id uuid NOT NULL,
    coach_id uuid NOT NULL
);


--
-- Name: team_competitions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_competitions (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    season character varying(20) NOT NULL,
    competition_name character varying(255) NOT NULL,
    serie integer,
    "position" integer,
    points integer DEFAULT 0,
    games_played integer DEFAULT 0,
    wins integer DEFAULT 0,
    draws integer DEFAULT 0,
    losses integer DEFAULT 0,
    goals_for integer DEFAULT 0,
    goals_against integer DEFAULT 0,
    next_opponents jsonb DEFAULT '[]'::jsonb,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: team_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_events (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    type character varying(20) NOT NULL,
    title character varying(120),
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    location character varying(255),
    notes text,
    created_by uuid,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT team_events_check CHECK ((ends_at > starts_at))
);


--
-- Name: team_playbooks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_playbooks (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    content jsonb NOT NULL,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: team_season_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_season_plans (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    competitive_start date,
    competitive_end date,
    objectives text,
    questions text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT team_season_plans_check CHECK ((competitive_end >= competitive_start))
);


--
-- Name: team_seasons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_seasons (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    training_start date NOT NULL,
    training_end date NOT NULL,
    generated_at timestamp with time zone,
    wellness_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT team_seasons_check CHECK ((training_end >= training_start))
);


--
-- Name: team_staff_functions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_staff_functions (
    team_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    staff_function character varying(30) NOT NULL,
    label character varying(60)
);


--
-- Name: team_warmups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_warmups (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    event_id uuid,
    content jsonb NOT NULL,
    updated_by uuid,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: team_week_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_week_plans (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    week_start date NOT NULL,
    objectives jsonb DEFAULT '[]'::jsonb NOT NULL,
    last_game_notes text,
    opponent_notes text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: teams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.teams (
    id uuid NOT NULL,
    name character varying(100) NOT NULL,
    schedule jsonb,
    activity_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    nivel character varying(20),
    tactics jsonb DEFAULT '["GR+3x1", "GR+4x0"]'::jsonb NOT NULL,
    CONSTRAINT teams_nivel_check CHECK (((nivel)::text = ANY ((ARRAY['BASICO'::character varying, 'ELEMENTAR'::character varying, 'INTERMEDIARIO'::character varying, 'ESPECIALIZACAO'::character varying])::text[])))
);


--
-- Name: training_blocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_blocks (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    name character varying(120) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    principles jsonb DEFAULT '[]'::jsonb NOT NULL,
    objectives jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT training_blocks_check CHECK ((ends_on >= starts_on))
);


--
-- Name: ut_plan_exercises; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ut_plan_exercises (
    id uuid NOT NULL,
    plan_id uuid NOT NULL,
    "position" integer NOT NULL,
    source_exercise_id uuid,
    source_version integer,
    content jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    not_done boolean DEFAULT false NOT NULL
);


--
-- Name: ut_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ut_plans (
    id uuid NOT NULL,
    event_id uuid,
    template_name character varying(120),
    objectives text,
    material text,
    observations text,
    version bigint DEFAULT 0 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    goals jsonb DEFAULT '[]'::jsonb NOT NULL,
    planned_rpe smallint,
    planned_minutes smallint,
    physical_emphasis character varying(60),
    actual_minutes smallint,
    prevention jsonb DEFAULT '{}'::jsonb NOT NULL,
    review jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ut_plans_check CHECK (((event_id IS NULL) <> (template_name IS NULL)))
);


--
-- Name: activities activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);


--
-- Name: assessment_values assessment_values_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessment_values
    ADD CONSTRAINT assessment_values_pkey PRIMARY KEY (assessment_id, athlete_id, metric_id);


--
-- Name: assessments assessments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_pkey PRIMARY KEY (id);


--
-- Name: association_settings association_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.association_settings
    ADD CONSTRAINT association_settings_pkey PRIMARY KEY (id);


--
-- Name: athlete_emd athlete_emd_athlete_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_emd
    ADD CONSTRAINT athlete_emd_athlete_id_key UNIQUE (athlete_id);


--
-- Name: athlete_emd athlete_emd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_emd
    ADD CONSTRAINT athlete_emd_pkey PRIMARY KEY (id);


--
-- Name: athlete_events athlete_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_events
    ADD CONSTRAINT athlete_events_pkey PRIMARY KEY (id);


--
-- Name: athlete_injuries athlete_injuries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_injuries
    ADD CONSTRAINT athlete_injuries_pkey PRIMARY KEY (id);


--
-- Name: athlete_measurements athlete_measurements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_measurements
    ADD CONSTRAINT athlete_measurements_pkey PRIMARY KEY (id);


--
-- Name: athlete_parent_heights athlete_parent_heights_athlete_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_parent_heights
    ADD CONSTRAINT athlete_parent_heights_athlete_id_key UNIQUE (athlete_id);


--
-- Name: athlete_parent_heights athlete_parent_heights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_parent_heights
    ADD CONSTRAINT athlete_parent_heights_pkey PRIMARY KEY (id);


--
-- Name: athlete_siblings athlete_siblings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_siblings
    ADD CONSTRAINT athlete_siblings_pkey PRIMARY KEY (athlete_id, sibling_id);


--
-- Name: athletes athletes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athletes
    ADD CONSTRAINT athletes_pkey PRIMARY KEY (id);


--
-- Name: call_up_players call_up_players_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_up_players
    ADD CONSTRAINT call_up_players_pkey PRIMARY KEY (call_up_id, athlete_id);


--
-- Name: call_ups call_ups_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_ups
    ADD CONSTRAINT call_ups_event_id_key UNIQUE (event_id);


--
-- Name: call_ups call_ups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_ups
    ADD CONSTRAINT call_ups_pkey PRIMARY KEY (id);


--
-- Name: coach_child_claim coach_child_claim_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_child_claim
    ADD CONSTRAINT coach_child_claim_pkey PRIMARY KEY (id);


--
-- Name: coach_children coach_children_coach_id_athlete_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_children
    ADD CONSTRAINT coach_children_coach_id_athlete_id_key UNIQUE (coach_id, athlete_id);


--
-- Name: coach_children coach_children_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_children
    ADD CONSTRAINT coach_children_pkey PRIMARY KEY (id);


--
-- Name: coach_resources coach_resources_document_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_resources
    ADD CONSTRAINT coach_resources_document_id_key UNIQUE (document_id);


--
-- Name: coach_resources coach_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_resources
    ADD CONSTRAINT coach_resources_pkey PRIMARY KEY (id);


--
-- Name: coach_staff_roles coach_staff_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_staff_roles
    ADD CONSTRAINT coach_staff_roles_pkey PRIMARY KEY (coach_id, role);


--
-- Name: coaches coaches_cognito_sub_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coaches
    ADD CONSTRAINT coaches_cognito_sub_key UNIQUE (cognito_sub);


--
-- Name: coaches coaches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coaches
    ADD CONSTRAINT coaches_pkey PRIMARY KEY (id);


--
-- Name: colonias_editions colonias_editions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.colonias_editions
    ADD CONSTRAINT colonias_editions_pkey PRIMARY KEY (id);


--
-- Name: colonias_enrollments colonias_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.colonias_enrollments
    ADD CONSTRAINT colonias_enrollments_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: duplicate_review duplicate_review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.duplicate_review
    ADD CONSTRAINT duplicate_review_pkey PRIMARY KEY (id);


--
-- Name: enrollment_submissions enrollment_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_submissions
    ADD CONSTRAINT enrollment_submissions_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: equipment_items equipment_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_items
    ADD CONSTRAINT equipment_items_pkey PRIMARY KEY (id);


--
-- Name: equipment_kit_groups equipment_kit_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_kit_groups
    ADD CONSTRAINT equipment_kit_groups_pkey PRIMARY KEY (name);


--
-- Name: equipment_kit_items equipment_kit_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_kit_items
    ADD CONSTRAINT equipment_kit_items_pkey PRIMARY KEY (kit_name, item_id);


--
-- Name: equipment_orders equipment_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_orders
    ADD CONSTRAINT equipment_orders_pkey PRIMARY KEY (id);


--
-- Name: exercise_versions exercise_versions_exercise_id_version_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_versions
    ADD CONSTRAINT exercise_versions_exercise_id_version_no_key UNIQUE (exercise_id, version_no);


--
-- Name: exercise_versions exercise_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_versions
    ADD CONSTRAINT exercise_versions_pkey PRIMARY KEY (id);


--
-- Name: exercises exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_pkey PRIMARY KEY (id);


--
-- Name: fee_suspensions fee_suspensions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fee_suspensions
    ADD CONSTRAINT fee_suspensions_pkey PRIMARY KEY (id);


--
-- Name: ferias_desportivas_daily_programs ferias_desportivas_daily_programs_edition_id_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_daily_programs
    ADD CONSTRAINT ferias_desportivas_daily_programs_edition_id_date_key UNIQUE (edition_id, date);


--
-- Name: ferias_desportivas_daily_programs ferias_desportivas_daily_programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_daily_programs
    ADD CONSTRAINT ferias_desportivas_daily_programs_pkey PRIMARY KEY (id);


--
-- Name: ferias_desportivas_editions ferias_desportivas_editions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_editions
    ADD CONSTRAINT ferias_desportivas_editions_pkey PRIMARY KEY (id);


--
-- Name: ferias_desportivas_enrollments ferias_desportivas_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_enrollments
    ADD CONSTRAINT ferias_desportivas_enrollments_pkey PRIMARY KEY (id);


--
-- Name: ferias_desportivas_price_tiers ferias_desportivas_price_tiers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_price_tiers
    ADD CONSTRAINT ferias_desportivas_price_tiers_pkey PRIMARY KEY (id);


--
-- Name: financial_categories financial_categories_name_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_categories
    ADD CONSTRAINT financial_categories_name_type_key UNIQUE (name, type);


--
-- Name: financial_categories financial_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_categories
    ADD CONSTRAINT financial_categories_pkey PRIMARY KEY (id);


--
-- Name: financial_entries financial_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_entries
    ADD CONSTRAINT financial_entries_pkey PRIMARY KEY (id);


--
-- Name: function_docs function_docs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.function_docs
    ADD CONSTRAINT function_docs_pkey PRIMARY KEY (id);


--
-- Name: game_details game_details_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_details
    ADD CONSTRAINT game_details_event_id_key UNIQUE (event_id);


--
-- Name: game_details game_details_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_details
    ADD CONSTRAINT game_details_pkey PRIMARY KEY (id);


--
-- Name: game_efforts game_efforts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_efforts
    ADD CONSTRAINT game_efforts_pkey PRIMARY KEY (event_id, athlete_id);


--
-- Name: game_events game_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_pkey PRIMARY KEY (id);


--
-- Name: game_half_ratings game_half_ratings_event_id_half_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_half_ratings
    ADD CONSTRAINT game_half_ratings_event_id_half_key UNIQUE (event_id, half);


--
-- Name: game_half_ratings game_half_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_half_ratings
    ADD CONSTRAINT game_half_ratings_pkey PRIMARY KEY (id);


--
-- Name: game_plans game_plans_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_plans
    ADD CONSTRAINT game_plans_event_id_key UNIQUE (event_id);


--
-- Name: game_plans game_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_plans
    ADD CONSTRAINT game_plans_pkey PRIMARY KEY (id);


--
-- Name: game_recording_locks game_recording_locks_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_recording_locks
    ADD CONSTRAINT game_recording_locks_event_id_key UNIQUE (event_id);


--
-- Name: game_recording_locks game_recording_locks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_recording_locks
    ADD CONSTRAINT game_recording_locks_pkey PRIMARY KEY (id);


--
-- Name: ifthenpay_transactions ifthenpay_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ifthenpay_transactions
    ADD CONSTRAINT ifthenpay_transactions_pkey PRIMARY KEY (id);


--
-- Name: injury_stage_changes injury_stage_changes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.injury_stage_changes
    ADD CONSTRAINT injury_stage_changes_pkey PRIMARY KEY (id);


--
-- Name: invoice_line_items invoice_line_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT invoice_line_items_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: locations locations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.locations
    ADD CONSTRAINT locations_pkey PRIMARY KEY (location);


--
-- Name: media_links media_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_links
    ADD CONSTRAINT media_links_pkey PRIMARY KEY (id);


--
-- Name: metric_definitions metric_definitions_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.metric_definitions
    ADD CONSTRAINT metric_definitions_code_key UNIQUE (code);


--
-- Name: metric_definitions metric_definitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.metric_definitions
    ADD CONSTRAINT metric_definitions_pkey PRIMARY KEY (id);


--
-- Name: news_articles news_articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_articles
    ADD CONSTRAINT news_articles_pkey PRIMARY KEY (id);


--
-- Name: otp_challenges otp_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_challenges
    ADD CONSTRAINT otp_challenges_pkey PRIMARY KEY (id);


--
-- Name: otp_failures otp_failures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_failures
    ADD CONSTRAINT otp_failures_pkey PRIMARY KEY (email);


--
-- Name: parent_change_log parent_change_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_change_log
    ADD CONSTRAINT parent_change_log_pkey PRIMARY KEY (id);


--
-- Name: parent_credits parent_credits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_credits
    ADD CONSTRAINT parent_credits_pkey PRIMARY KEY (id);


--
-- Name: parents parents_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parents
    ADD CONSTRAINT parents_email_key UNIQUE (email);


--
-- Name: parents parents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parents
    ADD CONSTRAINT parents_pkey PRIMARY KEY (id);


--
-- Name: payment_note_number_counter payment_note_number_counter_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_note_number_counter
    ADD CONSTRAINT payment_note_number_counter_pkey PRIMARY KEY (year);


--
-- Name: period_notes period_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_notes
    ADD CONSTRAINT period_notes_pkey PRIMARY KEY (id);


--
-- Name: period_notes period_notes_team_id_kind_period_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_notes
    ADD CONSTRAINT period_notes_team_id_kind_period_key_key UNIQUE (team_id, kind, period_key);


--
-- Name: player_principle_ratings player_principle_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_principle_ratings
    ADD CONSTRAINT player_principle_ratings_pkey PRIMARY KEY (id);


--
-- Name: player_principle_ratings player_principle_ratings_team_id_athlete_id_round_principle_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_principle_ratings
    ADD CONSTRAINT player_principle_ratings_team_id_athlete_id_round_principle_key UNIQUE (team_id, athlete_id, round, principle_code);


--
-- Name: programs programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT programs_pkey PRIMARY KEY (program);


--
-- Name: receipt_number_counter receipt_number_counter_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_number_counter
    ADD CONSTRAINT receipt_number_counter_pkey PRIMARY KEY (year);


--
-- Name: referencial_actions referencial_actions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_actions
    ADD CONSTRAINT referencial_actions_pkey PRIMARY KEY (code);


--
-- Name: referencial_fundamentos referencial_fundamentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_fundamentos
    ADD CONSTRAINT referencial_fundamentos_pkey PRIMARY KEY (code);


--
-- Name: referencial_moments referencial_moments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_moments
    ADD CONSTRAINT referencial_moments_pkey PRIMARY KEY (code);


--
-- Name: referencial_principle_fundamentos referencial_principle_fundamentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_principle_fundamentos
    ADD CONSTRAINT referencial_principle_fundamentos_pkey PRIMARY KEY (principle_code, fundamento_code);


--
-- Name: referencial_principles referencial_principles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_principles
    ADD CONSTRAINT referencial_principles_pkey PRIMARY KEY (code);


--
-- Name: season_blackouts season_blackouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.season_blackouts
    ADD CONSTRAINT season_blackouts_pkey PRIMARY KEY (id);


--
-- Name: seasons seasons_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_name_key UNIQUE (name);


--
-- Name: seasons seasons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_pkey PRIMARY KEY (id);


--
-- Name: session_attendance session_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attendance
    ADD CONSTRAINT session_attendance_pkey PRIMARY KEY (id);


--
-- Name: shedlock shedlock_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shedlock
    ADD CONSTRAINT shedlock_pkey PRIMARY KEY (name);


--
-- Name: sports sports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sports
    ADD CONSTRAINT sports_pkey PRIMARY KEY (sport);


--
-- Name: tactical_move_versions tactical_move_versions_move_id_version_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_move_versions
    ADD CONSTRAINT tactical_move_versions_move_id_version_no_key UNIQUE (move_id, version_no);


--
-- Name: tactical_move_versions tactical_move_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_move_versions
    ADD CONSTRAINT tactical_move_versions_pkey PRIMARY KEY (id);


--
-- Name: tactical_moves tactical_moves_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_moves
    ADD CONSTRAINT tactical_moves_pkey PRIMARY KEY (id);


--
-- Name: team_athletes team_athletes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_athletes
    ADD CONSTRAINT team_athletes_pkey PRIMARY KEY (team_id, athlete_id);


--
-- Name: team_coaches team_coaches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_coaches
    ADD CONSTRAINT team_coaches_pkey PRIMARY KEY (team_id, coach_id);


--
-- Name: team_competitions team_competitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_competitions
    ADD CONSTRAINT team_competitions_pkey PRIMARY KEY (id);


--
-- Name: team_competitions team_competitions_team_id_season_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_competitions
    ADD CONSTRAINT team_competitions_team_id_season_key UNIQUE (team_id, season);


--
-- Name: team_events team_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_events
    ADD CONSTRAINT team_events_pkey PRIMARY KEY (id);


--
-- Name: team_playbooks team_playbooks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_playbooks
    ADD CONSTRAINT team_playbooks_pkey PRIMARY KEY (id);


--
-- Name: team_playbooks team_playbooks_team_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_playbooks
    ADD CONSTRAINT team_playbooks_team_id_key UNIQUE (team_id);


--
-- Name: team_season_plans team_season_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_season_plans
    ADD CONSTRAINT team_season_plans_pkey PRIMARY KEY (id);


--
-- Name: team_season_plans team_season_plans_team_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_season_plans
    ADD CONSTRAINT team_season_plans_team_id_key UNIQUE (team_id);


--
-- Name: team_seasons team_seasons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_seasons
    ADD CONSTRAINT team_seasons_pkey PRIMARY KEY (id);


--
-- Name: team_seasons team_seasons_team_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_seasons
    ADD CONSTRAINT team_seasons_team_id_key UNIQUE (team_id);


--
-- Name: team_staff_functions team_staff_functions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_staff_functions
    ADD CONSTRAINT team_staff_functions_pkey PRIMARY KEY (team_id, coach_id, staff_function);


--
-- Name: team_warmups team_warmups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_warmups
    ADD CONSTRAINT team_warmups_pkey PRIMARY KEY (id);


--
-- Name: team_week_plans team_week_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_week_plans
    ADD CONSTRAINT team_week_plans_pkey PRIMARY KEY (id);


--
-- Name: team_week_plans team_week_plans_team_id_week_start_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_week_plans
    ADD CONSTRAINT team_week_plans_team_id_week_start_key UNIQUE (team_id, week_start);


--
-- Name: teams teams_activity_id_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_activity_id_name_key UNIQUE (activity_id, name);


--
-- Name: teams teams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);


--
-- Name: training_blocks training_blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_blocks
    ADD CONSTRAINT training_blocks_pkey PRIMARY KEY (id);


--
-- Name: financial_categories uq_financial_categories_system_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_categories
    ADD CONSTRAINT uq_financial_categories_system_key UNIQUE (system_key);


--
-- Name: ut_plan_exercises ut_plan_exercises_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plan_exercises
    ADD CONSTRAINT ut_plan_exercises_pkey PRIMARY KEY (id);


--
-- Name: ut_plans ut_plans_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plans
    ADD CONSTRAINT ut_plans_event_id_key UNIQUE (event_id);


--
-- Name: ut_plans ut_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plans
    ADD CONSTRAINT ut_plans_pkey PRIMARY KEY (id);


--
-- Name: idx_activities_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activities_level ON public.activities USING btree (level);


--
-- Name: idx_activities_program; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activities_program ON public.activities USING btree (program);


--
-- Name: idx_activities_season; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activities_season ON public.activities USING btree (season);


--
-- Name: idx_activities_sport; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activities_sport ON public.activities USING btree (sport);


--
-- Name: idx_assessment_values_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assessment_values_athlete ON public.assessment_values USING btree (athlete_id);


--
-- Name: idx_assessments_retest_of; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assessments_retest_of ON public.assessments USING btree (retest_of);


--
-- Name: idx_assessments_team; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assessments_team ON public.assessments USING btree (team_id, assessed_on);


--
-- Name: idx_athlete_events_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athlete_events_athlete ON public.athlete_events USING btree (athlete_id, created_at);


--
-- Name: idx_athlete_injuries_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athlete_injuries_athlete ON public.athlete_injuries USING btree (athlete_id, started_on);


--
-- Name: idx_athlete_measurements; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athlete_measurements ON public.athlete_measurements USING btree (athlete_id, kind, measured_on);


--
-- Name: idx_athlete_siblings_athlete_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athlete_siblings_athlete_id ON public.athlete_siblings USING btree (athlete_id);


--
-- Name: idx_athlete_siblings_sibling_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athlete_siblings_sibling_id ON public.athlete_siblings USING btree (sibling_id);


--
-- Name: idx_athletes_cc_norm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athletes_cc_norm ON public.athletes USING btree (public.athlete_normalize_id((cc)::text)) WHERE (cc IS NOT NULL);


--
-- Name: idx_athletes_name_key_birth_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athletes_name_key_birth_date ON public.athletes USING btree (name_key, birth_date);


--
-- Name: idx_athletes_nif_norm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athletes_nif_norm ON public.athletes USING btree (public.athlete_normalize_id((nif)::text)) WHERE (nif IS NOT NULL);


--
-- Name: idx_athletes_normalized_name_birth_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athletes_normalized_name_birth_date ON public.athletes USING btree (normalized_name, birth_date);


--
-- Name: idx_athletes_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_athletes_parent_id ON public.athletes USING btree (parent_id);


--
-- Name: idx_coach_children_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_coach_children_athlete ON public.coach_children USING btree (athlete_id);


--
-- Name: idx_coaches_email_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_coaches_email_lower ON public.coaches USING btree (lower((email)::text));


--
-- Name: idx_colonias_enrollments_edition_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_colonias_enrollments_edition_id ON public.colonias_enrollments USING btree (edition_id);


--
-- Name: idx_documents_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_documents_entity ON public.documents USING btree (entity_type, entity_id);


--
-- Name: idx_duplicate_review_pair_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_duplicate_review_pair_key ON public.duplicate_review USING btree (pair_key);


--
-- Name: idx_duplicate_review_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_duplicate_review_status ON public.duplicate_review USING btree (status);


--
-- Name: idx_enrollment_submissions_athlete_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollment_submissions_athlete_id ON public.enrollment_submissions USING btree (athlete_id);


--
-- Name: idx_enrollment_submissions_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollment_submissions_parent_id ON public.enrollment_submissions USING btree (parent_id);


--
-- Name: idx_enrollment_submissions_season; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollment_submissions_season ON public.enrollment_submissions USING btree (season);


--
-- Name: idx_enrollments_activity_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollments_activity_id ON public.enrollments USING btree (activity_id);


--
-- Name: idx_enrollments_athlete_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollments_athlete_id ON public.enrollments USING btree (athlete_id);


--
-- Name: idx_enrollments_replaced_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollments_replaced_by ON public.enrollments USING btree (replaced_by_enrollment_id) WHERE (replaced_by_enrollment_id IS NOT NULL);


--
-- Name: idx_enrollments_submission_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_enrollments_submission_id ON public.enrollments USING btree (submission_id);


--
-- Name: idx_equipment_orders_billing_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_equipment_orders_billing_month ON public.equipment_orders USING btree (billing_month);


--
-- Name: idx_equipment_orders_coach_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_equipment_orders_coach_id ON public.equipment_orders USING btree (coach_id);


--
-- Name: idx_equipment_orders_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_equipment_orders_parent_id ON public.equipment_orders USING btree (parent_id);


--
-- Name: idx_exercises_part; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exercises_part ON public.exercises USING btree (part);


--
-- Name: idx_fee_suspensions_athlete_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fee_suspensions_athlete_id ON public.fee_suspensions USING btree (athlete_id);


--
-- Name: idx_fee_suspensions_enrollment_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fee_suspensions_enrollment_id ON public.fee_suspensions USING btree (enrollment_id);


--
-- Name: idx_fee_suspensions_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fee_suspensions_parent_id ON public.fee_suspensions USING btree (parent_id);


--
-- Name: idx_ferias_desportivas_daily_programs_edition_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ferias_desportivas_daily_programs_edition_id ON public.ferias_desportivas_daily_programs USING btree (edition_id);


--
-- Name: idx_ferias_desportivas_enrollments_edition_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ferias_desportivas_enrollments_edition_id ON public.ferias_desportivas_enrollments USING btree (edition_id);


--
-- Name: idx_ferias_desportivas_enrollments_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ferias_desportivas_enrollments_parent_id ON public.ferias_desportivas_enrollments USING btree (parent_id);


--
-- Name: idx_financial_entries_category_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_financial_entries_category_id ON public.financial_entries USING btree (category_id);


--
-- Name: idx_financial_entries_coach_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_financial_entries_coach_id ON public.financial_entries USING btree (coach_id);


--
-- Name: idx_financial_entries_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_financial_entries_date ON public.financial_entries USING btree (date);


--
-- Name: idx_financial_entries_parent_entry_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_financial_entries_parent_entry_id ON public.financial_entries USING btree (parent_entry_id);


--
-- Name: idx_financial_entries_recurring; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_financial_entries_recurring ON public.financial_entries USING btree (is_recurring) WHERE (is_recurring = true);


--
-- Name: idx_game_events_game; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_game_events_game ON public.game_events USING btree (event_id, half, second, seq);


--
-- Name: idx_ifthenpay_transactions_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ifthenpay_transactions_invoice_id ON public.ifthenpay_transactions USING btree (invoice_id);


--
-- Name: idx_injury_stage_changes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_injury_stage_changes ON public.injury_stage_changes USING btree (injury_id, changed_on);


--
-- Name: idx_invoice_line_items_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_line_items_invoice_id ON public.invoice_line_items USING btree (invoice_id);


--
-- Name: idx_invoices_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_parent_id ON public.invoices USING btree (parent_id);


--
-- Name: idx_invoices_reference_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_reference_month ON public.invoices USING btree (reference_month);


--
-- Name: idx_invoices_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_status ON public.invoices USING btree (status);


--
-- Name: idx_media_links_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_links_event ON public.media_links USING btree (event_id);


--
-- Name: idx_news_articles_visible_published_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_news_articles_visible_published_at ON public.news_articles USING btree (visible, published_at DESC);


--
-- Name: idx_otp_challenges_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_challenges_email ON public.otp_challenges USING btree (email);


--
-- Name: idx_otp_challenges_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_challenges_expires_at ON public.otp_challenges USING btree (expires_at);


--
-- Name: idx_parent_change_log_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_change_log_parent ON public.parent_change_log USING btree (parent_id, created_at);


--
-- Name: idx_parent_change_log_unseen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_change_log_unseen ON public.parent_change_log USING btree (created_at) WHERE (seen_at IS NULL);


--
-- Name: idx_parent_credits_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_credits_parent_id ON public.parent_credits USING btree (parent_id);


--
-- Name: idx_parent_credits_remaining; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_parent_credits_remaining ON public.parent_credits USING btree (parent_id) WHERE (remaining > (0)::numeric);


--
-- Name: idx_season_blackouts_season; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_season_blackouts_season ON public.season_blackouts USING btree (season);


--
-- Name: idx_season_blackouts_team; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_season_blackouts_team ON public.season_blackouts USING btree (team_id);


--
-- Name: idx_session_attendance_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_attendance_athlete ON public.session_attendance USING btree (athlete_id);


--
-- Name: idx_team_athletes_athlete_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_team_athletes_athlete_id ON public.team_athletes USING btree (athlete_id);


--
-- Name: idx_team_events_team_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_team_events_team_start ON public.team_events USING btree (team_id, starts_at);


--
-- Name: idx_teams_activity_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_teams_activity_id ON public.teams USING btree (activity_id);


--
-- Name: idx_training_blocks_team_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_blocks_team_start ON public.training_blocks USING btree (team_id, starts_on);


--
-- Name: idx_ut_plan_exercises_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ut_plan_exercises_plan ON public.ut_plan_exercises USING btree (plan_id, "position");


--
-- Name: invoices_parent_month_regular_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX invoices_parent_month_regular_key ON public.invoices USING btree (parent_id, reference_month) WHERE (off_cycle = false);


--
-- Name: uq_coach_child_claim_pending_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_coach_child_claim_pending_parent ON public.coach_child_claim USING btree (parent_id) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: uq_documents_non_news_image_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_documents_non_news_image_slot ON public.documents USING btree (entity_type, entity_id, doc_type) WHERE ((NOT (((entity_type)::text = 'NEWS'::text) AND ((doc_type)::text = 'NEWS_IMAGE'::text))) AND ((doc_type)::text <> ALL ((ARRAY['EXERCISE_DIAGRAM'::character varying, 'COACH_RESOURCE'::character varying, 'MEDICAL_CLEARANCE'::character varying, 'INVOICE_DOCUMENT'::character varying])::text[])));


--
-- Name: uq_duplicate_review_pending_pair; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_duplicate_review_pending_pair ON public.duplicate_review USING btree (pair_key) WHERE ((status)::text = 'PENDING'::text);


--
-- Name: uq_enrollment_athlete_activity_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_enrollment_athlete_activity_active ON public.enrollments USING btree (athlete_id, activity_id) WHERE ((status)::text <> 'CANCELLED'::text);


--
-- Name: uq_function_docs_event; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_function_docs_event ON public.function_docs USING btree (event_id, kind) WHERE (event_id IS NOT NULL);


--
-- Name: uq_function_docs_team; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_function_docs_team ON public.function_docs USING btree (team_id, kind) WHERE (event_id IS NULL);


--
-- Name: uq_session_attendance_athlete; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_session_attendance_athlete ON public.session_attendance USING btree (event_id, athlete_id) WHERE (athlete_id IS NOT NULL);


--
-- Name: uq_team_warmups_event; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_team_warmups_event ON public.team_warmups USING btree (event_id) WHERE (event_id IS NOT NULL);


--
-- Name: uq_team_warmups_team; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_team_warmups_team ON public.team_warmups USING btree (team_id) WHERE (event_id IS NULL);


--
-- Name: ux_ifthenpay_transactions_order_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_ifthenpay_transactions_order_id ON public.ifthenpay_transactions USING btree (order_id);


--
-- Name: ux_invoices_payment_note_number; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_invoices_payment_note_number ON public.invoices USING btree (payment_note_number) WHERE (payment_note_number IS NOT NULL);


--
-- Name: ux_invoices_receipt_number; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_invoices_receipt_number ON public.invoices USING btree (receipt_number) WHERE (receipt_number IS NOT NULL);


--
-- Name: athletes trg_athlete_normalized_name; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_athlete_normalized_name BEFORE INSERT OR UPDATE OF name ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.athlete_set_normalized_name();


--
-- Name: activities activities_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id);


--
-- Name: activities activities_kit_name_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_kit_name_fkey FOREIGN KEY (kit_name) REFERENCES public.equipment_kit_groups(name) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: assessment_values assessment_values_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessment_values
    ADD CONSTRAINT assessment_values_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE CASCADE;


--
-- Name: assessment_values assessment_values_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessment_values
    ADD CONSTRAINT assessment_values_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: assessment_values assessment_values_metric_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessment_values
    ADD CONSTRAINT assessment_values_metric_id_fkey FOREIGN KEY (metric_id) REFERENCES public.metric_definitions(id);


--
-- Name: assessments assessments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: assessments assessments_retest_of_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_retest_of_fkey FOREIGN KEY (retest_of) REFERENCES public.assessments(id) ON DELETE SET NULL;


--
-- Name: assessments assessments_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: assessments assessments_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_emd athlete_emd_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_emd
    ADD CONSTRAINT athlete_emd_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_emd athlete_emd_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_emd
    ADD CONSTRAINT athlete_emd_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_injuries athlete_injuries_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_injuries
    ADD CONSTRAINT athlete_injuries_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_injuries athlete_injuries_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_injuries
    ADD CONSTRAINT athlete_injuries_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_injuries athlete_injuries_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_injuries
    ADD CONSTRAINT athlete_injuries_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_measurements athlete_measurements_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_measurements
    ADD CONSTRAINT athlete_measurements_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_measurements athlete_measurements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_measurements
    ADD CONSTRAINT athlete_measurements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_parent_heights athlete_parent_heights_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_parent_heights
    ADD CONSTRAINT athlete_parent_heights_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_parent_heights athlete_parent_heights_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_parent_heights
    ADD CONSTRAINT athlete_parent_heights_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: athlete_siblings athlete_siblings_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_siblings
    ADD CONSTRAINT athlete_siblings_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_siblings athlete_siblings_sibling_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_siblings
    ADD CONSTRAINT athlete_siblings_sibling_id_fkey FOREIGN KEY (sibling_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athletes athletes_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athletes
    ADD CONSTRAINT athletes_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: call_up_players call_up_players_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_up_players
    ADD CONSTRAINT call_up_players_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: call_up_players call_up_players_call_up_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_up_players
    ADD CONSTRAINT call_up_players_call_up_id_fkey FOREIGN KEY (call_up_id) REFERENCES public.call_ups(id) ON DELETE CASCADE;


--
-- Name: call_ups call_ups_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_ups
    ADD CONSTRAINT call_ups_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: call_ups call_ups_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.call_ups
    ADD CONSTRAINT call_ups_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: coach_child_claim coach_child_claim_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_child_claim
    ADD CONSTRAINT coach_child_claim_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: coach_children coach_children_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_children
    ADD CONSTRAINT coach_children_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: coach_children coach_children_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_children
    ADD CONSTRAINT coach_children_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id) ON DELETE CASCADE;


--
-- Name: coach_resources coach_resources_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_resources
    ADD CONSTRAINT coach_resources_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: coach_resources coach_resources_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_resources
    ADD CONSTRAINT coach_resources_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: coach_staff_roles coach_staff_roles_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_staff_roles
    ADD CONSTRAINT coach_staff_roles_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id) ON DELETE CASCADE;


--
-- Name: colonias_enrollments colonias_enrollments_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.colonias_enrollments
    ADD CONSTRAINT colonias_enrollments_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: colonias_enrollments colonias_enrollments_edition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.colonias_enrollments
    ADD CONSTRAINT colonias_enrollments_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES public.colonias_editions(id);


--
-- Name: colonias_enrollments colonias_enrollments_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.colonias_enrollments
    ADD CONSTRAINT colonias_enrollments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: duplicate_review duplicate_review_matched_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.duplicate_review
    ADD CONSTRAINT duplicate_review_matched_athlete_id_fkey FOREIGN KEY (matched_athlete_id) REFERENCES public.athletes(id);


--
-- Name: duplicate_review duplicate_review_new_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.duplicate_review
    ADD CONSTRAINT duplicate_review_new_athlete_id_fkey FOREIGN KEY (new_athlete_id) REFERENCES public.athletes(id);


--
-- Name: enrollment_submissions enrollment_submissions_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_submissions
    ADD CONSTRAINT enrollment_submissions_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: enrollment_submissions enrollment_submissions_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_submissions
    ADD CONSTRAINT enrollment_submissions_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: enrollments enrollments_activity_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES public.activities(id);


--
-- Name: enrollments enrollments_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: enrollments enrollments_replaced_by_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_replaced_by_enrollment_id_fkey FOREIGN KEY (replaced_by_enrollment_id) REFERENCES public.enrollments(id) ON DELETE SET NULL;


--
-- Name: enrollments enrollments_submission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES public.enrollment_submissions(id);


--
-- Name: equipment_items equipment_items_image_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_items
    ADD CONSTRAINT equipment_items_image_document_id_fkey FOREIGN KEY (image_document_id) REFERENCES public.documents(id) ON DELETE SET NULL;


--
-- Name: equipment_kit_items equipment_kit_items_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_kit_items
    ADD CONSTRAINT equipment_kit_items_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.equipment_items(id);


--
-- Name: equipment_kit_items equipment_kit_items_kit_name_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_kit_items
    ADD CONSTRAINT equipment_kit_items_kit_name_fkey FOREIGN KEY (kit_name) REFERENCES public.equipment_kit_groups(name) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: equipment_orders equipment_orders_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_orders
    ADD CONSTRAINT equipment_orders_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: equipment_orders equipment_orders_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_orders
    ADD CONSTRAINT equipment_orders_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id);


--
-- Name: equipment_orders equipment_orders_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_orders
    ADD CONSTRAINT equipment_orders_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: exercise_versions exercise_versions_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_versions
    ADD CONSTRAINT exercise_versions_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: exercise_versions exercise_versions_exercise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercise_versions
    ADD CONSTRAINT exercise_versions_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES public.exercises(id) ON DELETE CASCADE;


--
-- Name: exercises exercises_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: exercises exercises_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exercises
    ADD CONSTRAINT exercises_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: fee_suspensions fee_suspensions_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fee_suspensions
    ADD CONSTRAINT fee_suspensions_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: fee_suspensions fee_suspensions_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fee_suspensions
    ADD CONSTRAINT fee_suspensions_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id);


--
-- Name: fee_suspensions fee_suspensions_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fee_suspensions
    ADD CONSTRAINT fee_suspensions_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: ferias_desportivas_daily_programs ferias_desportivas_daily_programs_edition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_daily_programs
    ADD CONSTRAINT ferias_desportivas_daily_programs_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES public.ferias_desportivas_editions(id) ON DELETE CASCADE;


--
-- Name: ferias_desportivas_enrollments ferias_desportivas_enrollments_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_enrollments
    ADD CONSTRAINT ferias_desportivas_enrollments_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id);


--
-- Name: ferias_desportivas_enrollments ferias_desportivas_enrollments_edition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_enrollments
    ADD CONSTRAINT ferias_desportivas_enrollments_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES public.ferias_desportivas_editions(id);


--
-- Name: ferias_desportivas_enrollments ferias_desportivas_enrollments_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_enrollments
    ADD CONSTRAINT ferias_desportivas_enrollments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: ferias_desportivas_price_tiers ferias_desportivas_price_tiers_edition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ferias_desportivas_price_tiers
    ADD CONSTRAINT ferias_desportivas_price_tiers_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES public.ferias_desportivas_editions(id) ON DELETE CASCADE;


--
-- Name: financial_entries financial_entries_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_entries
    ADD CONSTRAINT financial_entries_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.financial_categories(id);


--
-- Name: financial_entries financial_entries_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_entries
    ADD CONSTRAINT financial_entries_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: financial_entries financial_entries_parent_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_entries
    ADD CONSTRAINT financial_entries_parent_entry_id_fkey FOREIGN KEY (parent_entry_id) REFERENCES public.financial_entries(id) ON DELETE SET NULL;


--
-- Name: invoice_line_items fk_invoice_line_items_colonias_enrollment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_colonias_enrollment FOREIGN KEY (colonias_enrollment_id) REFERENCES public.colonias_enrollments(id);


--
-- Name: invoice_line_items fk_invoice_line_items_equipment_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_equipment_order FOREIGN KEY (equipment_order_id) REFERENCES public.equipment_orders(id);


--
-- Name: invoice_line_items fk_invoice_line_items_ferias_desportivas_enrollment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT fk_invoice_line_items_ferias_desportivas_enrollment FOREIGN KEY (ferias_desportivas_enrollment_id) REFERENCES public.ferias_desportivas_enrollments(id);


--
-- Name: function_docs function_docs_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.function_docs
    ADD CONSTRAINT function_docs_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: function_docs function_docs_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.function_docs
    ADD CONSTRAINT function_docs_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: function_docs function_docs_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.function_docs
    ADD CONSTRAINT function_docs_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: game_details game_details_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_details
    ADD CONSTRAINT game_details_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: game_efforts game_efforts_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_efforts
    ADD CONSTRAINT game_efforts_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: game_efforts game_efforts_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_efforts
    ADD CONSTRAINT game_efforts_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: game_efforts game_efforts_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_efforts
    ADD CONSTRAINT game_efforts_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: game_events game_events_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE SET NULL;


--
-- Name: game_events game_events_athlete_in_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_athlete_in_id_fkey FOREIGN KEY (athlete_in_id) REFERENCES public.athletes(id) ON DELETE SET NULL;


--
-- Name: game_events game_events_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: game_events game_events_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: game_half_ratings game_half_ratings_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_half_ratings
    ADD CONSTRAINT game_half_ratings_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: game_half_ratings game_half_ratings_rated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_half_ratings
    ADD CONSTRAINT game_half_ratings_rated_by_fkey FOREIGN KEY (rated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: game_plans game_plans_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_plans
    ADD CONSTRAINT game_plans_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: game_plans game_plans_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_plans
    ADD CONSTRAINT game_plans_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: game_recording_locks game_recording_locks_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_recording_locks
    ADD CONSTRAINT game_recording_locks_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id) ON DELETE CASCADE;


--
-- Name: game_recording_locks game_recording_locks_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_recording_locks
    ADD CONSTRAINT game_recording_locks_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: ifthenpay_transactions ifthenpay_transactions_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ifthenpay_transactions
    ADD CONSTRAINT ifthenpay_transactions_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);


--
-- Name: injury_stage_changes injury_stage_changes_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.injury_stage_changes
    ADD CONSTRAINT injury_stage_changes_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: injury_stage_changes injury_stage_changes_injury_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.injury_stage_changes
    ADD CONSTRAINT injury_stage_changes_injury_id_fkey FOREIGN KEY (injury_id) REFERENCES public.athlete_injuries(id) ON DELETE CASCADE;


--
-- Name: invoice_line_items invoice_line_items_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT invoice_line_items_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id);


--
-- Name: invoice_line_items invoice_line_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_line_items
    ADD CONSTRAINT invoice_line_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoices invoices_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: media_links media_links_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_links
    ADD CONSTRAINT media_links_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: media_links media_links_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_links
    ADD CONSTRAINT media_links_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: parent_change_log parent_change_log_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_change_log
    ADD CONSTRAINT parent_change_log_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: parent_change_log parent_change_log_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_change_log
    ADD CONSTRAINT parent_change_log_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id) ON DELETE CASCADE;


--
-- Name: parent_credits parent_credits_applied_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_credits
    ADD CONSTRAINT parent_credits_applied_invoice_id_fkey FOREIGN KEY (applied_invoice_id) REFERENCES public.invoices(id);


--
-- Name: parent_credits parent_credits_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parent_credits
    ADD CONSTRAINT parent_credits_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parents(id);


--
-- Name: period_notes period_notes_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_notes
    ADD CONSTRAINT period_notes_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: player_principle_ratings player_principle_ratings_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_principle_ratings
    ADD CONSTRAINT player_principle_ratings_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: player_principle_ratings player_principle_ratings_rated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_principle_ratings
    ADD CONSTRAINT player_principle_ratings_rated_by_fkey FOREIGN KEY (rated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: player_principle_ratings player_principle_ratings_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.player_principle_ratings
    ADD CONSTRAINT player_principle_ratings_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: referencial_principle_fundamentos referencial_principle_fundamentos_fundamento_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_principle_fundamentos
    ADD CONSTRAINT referencial_principle_fundamentos_fundamento_code_fkey FOREIGN KEY (fundamento_code) REFERENCES public.referencial_fundamentos(code);


--
-- Name: referencial_principle_fundamentos referencial_principle_fundamentos_principle_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referencial_principle_fundamentos
    ADD CONSTRAINT referencial_principle_fundamentos_principle_code_fkey FOREIGN KEY (principle_code) REFERENCES public.referencial_principles(code);


--
-- Name: season_blackouts season_blackouts_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.season_blackouts
    ADD CONSTRAINT season_blackouts_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: session_attendance session_attendance_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attendance
    ADD CONSTRAINT session_attendance_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: session_attendance session_attendance_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attendance
    ADD CONSTRAINT session_attendance_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: session_attendance session_attendance_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_attendance
    ADD CONSTRAINT session_attendance_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: tactical_move_versions tactical_move_versions_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_move_versions
    ADD CONSTRAINT tactical_move_versions_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: tactical_move_versions tactical_move_versions_move_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_move_versions
    ADD CONSTRAINT tactical_move_versions_move_id_fkey FOREIGN KEY (move_id) REFERENCES public.tactical_moves(id) ON DELETE CASCADE;


--
-- Name: tactical_moves tactical_moves_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_moves
    ADD CONSTRAINT tactical_moves_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: tactical_moves tactical_moves_forked_from_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_moves
    ADD CONSTRAINT tactical_moves_forked_from_id_fkey FOREIGN KEY (forked_from_id) REFERENCES public.tactical_moves(id) ON DELETE SET NULL;


--
-- Name: tactical_moves tactical_moves_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tactical_moves
    ADD CONSTRAINT tactical_moves_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: team_athletes team_athletes_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_athletes
    ADD CONSTRAINT team_athletes_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: team_athletes team_athletes_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_athletes
    ADD CONSTRAINT team_athletes_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_coaches team_coaches_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_coaches
    ADD CONSTRAINT team_coaches_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.coaches(id) ON DELETE CASCADE;


--
-- Name: team_coaches team_coaches_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_coaches
    ADD CONSTRAINT team_coaches_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_competitions team_competitions_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_competitions
    ADD CONSTRAINT team_competitions_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_events team_events_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_events
    ADD CONSTRAINT team_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: team_events team_events_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_events
    ADD CONSTRAINT team_events_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_events team_events_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_events
    ADD CONSTRAINT team_events_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: team_playbooks team_playbooks_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_playbooks
    ADD CONSTRAINT team_playbooks_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_playbooks team_playbooks_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_playbooks
    ADD CONSTRAINT team_playbooks_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: team_season_plans team_season_plans_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_season_plans
    ADD CONSTRAINT team_season_plans_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_seasons team_seasons_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_seasons
    ADD CONSTRAINT team_seasons_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_staff_functions team_staff_functions_team_id_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_staff_functions
    ADD CONSTRAINT team_staff_functions_team_id_coach_id_fkey FOREIGN KEY (team_id, coach_id) REFERENCES public.team_coaches(team_id, coach_id) ON DELETE CASCADE;


--
-- Name: team_warmups team_warmups_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_warmups
    ADD CONSTRAINT team_warmups_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: team_warmups team_warmups_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_warmups
    ADD CONSTRAINT team_warmups_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: team_warmups team_warmups_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_warmups
    ADD CONSTRAINT team_warmups_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: team_week_plans team_week_plans_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_week_plans
    ADD CONSTRAINT team_week_plans_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: teams teams_activity_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES public.activities(id) ON DELETE CASCADE;


--
-- Name: training_blocks training_blocks_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_blocks
    ADD CONSTRAINT training_blocks_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- Name: ut_plan_exercises ut_plan_exercises_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plan_exercises
    ADD CONSTRAINT ut_plan_exercises_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.ut_plans(id) ON DELETE CASCADE;


--
-- Name: ut_plans ut_plans_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plans
    ADD CONSTRAINT ut_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- Name: ut_plans ut_plans_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plans
    ADD CONSTRAINT ut_plans_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.team_events(id) ON DELETE CASCADE;


--
-- Name: ut_plans ut_plans_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ut_plans
    ADD CONSTRAINT ut_plans_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.coaches(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--



-- Reference data
INSERT INTO public.association_settings VALUES (1, 10.00, 10.00, 10.00, 8, false, false, false, false, '["Adapt. Meio Aquático — Bebés: Obrigatória a presença de um adulto na piscina."]', 1, 20, 8, 30, 15);
INSERT INTO public.coach_resources VALUES ('547fde3a-1fc6-4c71-bbaf-301b05535daa', 'Indicadores de desempenho no UEFA Futsal EURO 2018', 'TRAINING', 'LINK', 'Santos et al. 2020', 'https://docta.ucm.es/bitstreams/21e8cbcf-89f5-4087-b948-1d69b76beef6/download', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('cc0c458d-5e1b-42b7-aa3a-b3757f3af946', 'Indicadores de jogo nos play-offs', 'TRAINING', 'LINK', 'Méndez et al. 2019', 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.01370/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('94e438c9-f72d-487a-b098-9c27d81b1c6b', '5x4 com guarda-redes-jogador', 'TRAINING', 'LINK', 'Méndez-Domínguez et al. 2021', 'https://revista-apunts.com/en/?p=35263', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('f3a2bb8a-005c-4cfb-b9ac-1db79f1528dd', 'Origem dos golos no futsal', 'TRAINING', 'LINK', 'Amatria et al. 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8046907', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('75241783-a75b-4cce-8963-89df03f48141', 'Padrões de recuperação da bola no futsal jovem', 'TRAINING', 'LINK', 'Human Movement 2021', 'https://hummov.awf.wroc.pl/Analysis-of-patterns-of-ball-recovery-in-youth-futsal,125864,0,2.html', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('65065391-2bd1-40a3-8aed-0b411f58e0bd', 'FUT-SAT, avaliação do comportamento tático', 'TRAINING', 'LINK', 'Costa et al. 2011', 'https://revistas.rcaap.pt/motricidade/article/download/121/112/249', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('c338e0d7-56b7-42f4-adfb-40a9dcf698a6', 'Jogos reduzidos em sub-17 de futsal', 'TRAINING', 'LINK', 'Gomes et al. 2024', 'https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1376024/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('6dff413d-6b16-4259-8fa8-85e00d01fa21', 'Área por jogador nos jogos reduzidos', 'TRAINING', 'LINK', 'Rumpf et al. 2025', 'https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2025.1592536/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('a700886b-e06b-441d-9511-460219c8c724', 'FIFA Futsal Goalkeeper Manual', 'GOALKEEPER', 'LINK', 'FIFA Training Centre', 'https://fifatrainingcentre.com/media/native/community-area-document/resources/futsal/FIFA_GFD_Futsal_Goalkeeper_Manual_EN.pdf', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('72b50fdf-1709-4175-b565-88a904d3dd61', 'Desempenho defensivo do guarda-redes em 260 jogos profissionais', 'GOALKEEPER', 'LINK', 'De Paula Ramos et al. 2026', 'https://www.citedrive.com/en/discovery/determinants-of-goalkeeper-defensive-performance-in-professional-futsal-a-multilevel-analysis-of-match-and-shot-contexts/', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('58ddb9ba-13a6-4331-aeef-965b98577cdc', 'Modelo de eficiência das ações do guarda-redes', 'GOALKEEPER', 'LINK', 'Human Movement 2020', 'https://hummov.awf.wroc.pl/A-model-of-the-efficiency-of-goalkeepers-actions-in-futsal,122550,0,2.html', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('0aaff28b-526a-4707-99fc-7bc0a2d2759a', 'Desempenho físico e seleção de talentos em sub-15 portugueses', 'PHYSICAL', 'LINK', 'Ribeiro et al. 2025', 'https://doi.org/10.1080/02701367.2025.2529506', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('70fc4aa6-391e-4f2b-bc53-2e8418cb6bb6', 'Exigências físicas do futsal, revisão', 'PHYSICAL', 'LINK', 'Spyrou et al. 2020', 'https://frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.569897/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('abd333ca-b574-4551-bc30-e165905aa573', 'Carga de treino por sRPE no futsal jovem', 'PHYSICAL', 'LINK', 'Milanez 2012', 'https://revistas.usp.br/rbefe/en/article/view/16869', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('a3883f01-d9e6-4bea-97d7-69af6928e05b', 'Correlação em medidas repetidas', 'PHYSICAL', 'LINK', 'Bakdash & Marusich 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5383908', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('550806fe-2910-488d-b980-aeee09726c2e', 'Limitações do rácio ACWR', 'PHYSICAL', 'LINK', 'Impellizzeri et al. 2020', 'https://doi.org/10.1123/ijspp.2019-0864', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('61081476-81d9-4301-8463-c9b1fd03715a', 'Aquecimentos no futsal de elite', 'PHYSICAL', 'LINK', 'Silva et al. 2020', 'https://frontiersin.org/articles/10.3389/fpsyg.2020.584602/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('c38b9f18-0d5f-44b4-9543-82af4dc461a0', 'Reaquecimento ao intervalo', 'PHYSICAL', 'LINK', 'Mohr et al. 2004', 'https://lida.sport-iat.de/ta/Record/4008685?lng=en', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('98436912-d649-4333-8f88-8df40454a0e5', 'Reaquecimento dos suplentes', 'PHYSICAL', 'LINK', 'Hills et al. 2020', 'https://research.leedstrinity.ac.uk/en/publications/modifying-the-pre-pitch-entry-practices-of-professional-soccer-su/', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('d030f3e9-cd24-492a-ab79-90bf06b40f9d', 'Treino de força em jovens, consenso internacional', 'PHYSICAL', 'LINK', 'Lloyd et al. 2014', 'https://doi.org/10.1136/bjsports-2013-092952', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('7e5d3e8e-84e9-46b6-9f64-209753e7e115', 'Desenvolvimento atlético a longo prazo', 'PHYSICAL', 'LINK', 'NSCA 2016', 'https://dxpprod.nsca.com/globalassets/education/nsca_position_statement_on_ltad.pdf', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('8411a520-72e0-4581-8125-a48aaa1b5a2a', 'Medir o salto com a app My Jump em crianças', 'PHYSICAL', 'LINK', 'Bogataj et al. 2020', 'https://www.mdpi.com/1660-4601/17/10/3708', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('c84b29ba-75e4-45ea-a401-90d7a542f470', 'Medir o sprint com a app MySprint', 'PHYSICAL', 'LINK', 'Romero-Franco et al. 2017', 'https://digitum.um.es/entities/publication/d6cc4099-bb5c-499a-8faf-99ae85fd43b4', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('a90b1f0b-799c-40e2-b438-a375c541719f', 'Valores de referência de jovens futebolistas portugueses', 'PHYSICAL', 'LINK', 'Pedretti et al. 2019', 'https://ws208.juntadeandalucia.es/ojs/index.php/ramd/article/download/36/929?inline=1', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('1c3688b1-eddb-4bb6-a4ba-465fda11c41d', 'FIFA 11+ Kids', 'HEALTH', 'LINK', 'Cartão oficial', 'https://static1.squarespace.com/static/595ea7d6e58c62dce01d1625/t/64b9d18711cb7e59947520b8/1689899407499/FIFA-11-Kids+%281%29.pdf', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('8e756453-1666-4b0e-9c8b-672b54eac2d9', 'FIFA 11+ Kids, ensaio clínico', 'HEALTH', 'LINK', 'Rössler et al. 2018', 'https://search.pedro.org.au/search-results/record-detail/53532', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('931bae10-5256-4e8e-806c-b2609ee2d1a9', 'FIFA 11+ no futsal', 'HEALTH', 'LINK', 'Lopes et al. 2020', 'https://www.bisp-surf.de/Record/PU202010009266', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('26fccc95-6784-4ec9-a337-3ab273b2374f', 'Adução de Copenhaga na prevenção de lesões na virilha', 'HEALTH', 'LINK', 'Harøy et al. 2019', 'https://bjsm.bmj.com/content/53/3/150.abstract', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('081fdc35-5fe4-4570-8deb-c6a8d0bfe818', 'Copenhaga e Nórdico em sub-18', 'HEALTH', 'LINK', 'Fujisaki et al. 2022', 'https://ijspt.scholasticahq.com/article/36631-effects-of-a-groin-pain-prevention-program-in-male-high-school-soccer-players-a-cluster-randomized-controlled-trial', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('3d77ce36-2a54-485f-9028-2b98d962b499', 'Efeito da idade relativa no futsal português', 'HEALTH', 'LINK', 'Figueiredo et al. 2021', 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.679476/full', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.coach_resources VALUES ('7f50323f-925b-4981-ba81-b3244155dc5e', 'Estimar a maturação em jovens, comparação de métodos', 'HEALTH', 'LINK', 'Monasterio et al. 2024', 'https://www.citedrive.com/en/discovery/estimating-maturity-status-in-elite-youth-soccer-players-evaluation-of-methods', NULL, NULL, '2026-11-07 00:13:43.338034+00', '2026-11-07 00:13:43.338034+00');
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000001', 'T-shirt de jogo (azul)', 'Kit', 'Futsal', NULL, 25.00, 1, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000002', 'T-shirt de jogo (bordeaux)', 'Kit', 'Futsal', NULL, 25.00, 2, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000003', 'Calções de jogo', 'Kit', 'Futsal', NULL, 15.00, 3, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000004', 'Meias azuis', 'Kit', 'Futsal', NULL, 8.00, 4, '{"4-6 (23-26)","8-10 (27-30)","10-12 (31-34)","12-14 (35-38)","14-S (39-42)","Adulto (43-46)"}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000005', 'Meias brancas', 'Kit', 'Futsal', NULL, 8.00, 5, '{"4-6 (23-26)","8-10 (27-30)","10-12 (31-34)","12-14 (35-38)","14-S (39-42)","Adulto (43-46)"}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000006', 'T-shirt de jogo (azul)', 'Kit', 'Voleibol', NULL, 25.00, 6, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000007', 'T-shirt de jogo (bordeaux)', 'Kit', 'Voleibol', NULL, 25.00, 7, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000008', 'Calções de voleibol', 'Kit', 'Voleibol', NULL, 15.00, 8, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000010', 'T-shirt treino', 'Extra', NULL, NULL, 15.00, 10, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000011', 'T-shirt treino voleibol', 'Extra', NULL, NULL, 15.00, 11, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000012', 'T-shirt saída', 'Extra', NULL, NULL, 15.00, 12, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000013', '2ª T-shirt de jogo', 'Extra', NULL, NULL, 25.00, 13, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000014', '2º Calções de jogo', 'Extra', NULL, NULL, 15.00, 14, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000015', 'Calções saída', 'Extra', NULL, NULL, 12.00, 15, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000016', 'Calças fato de treino', 'Extra', NULL, NULL, 25.00, 16, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000017', 'Sweat com capuz', 'Extra', NULL, NULL, 30.00, 17, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000018', 'Blusão', 'Extra', NULL, NULL, 35.00, 18, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000019', 'Camisola térmica azul', 'Extra', NULL, NULL, 20.00, 19, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000020', 'Camisola térmica bordeaux', 'Extra', NULL, NULL, 20.00, 20, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000021', 'Camisola térmica branca', 'Extra', NULL, NULL, 20.00, 21, '{4,6,8,10,12,14,S,M,L,XL}', true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000022', 'Mochila grande', 'Extra', NULL, NULL, 25.00, 22, NULL, true, NULL);
INSERT INTO public.equipment_items VALUES ('10000000-0000-0000-0000-000000000023', 'Mochila pequena', 'Extra', NULL, NULL, 18.00, 23, NULL, true, NULL);
INSERT INTO public.equipment_kit_groups VALUES ('Futsal', 70.00);
INSERT INTO public.equipment_kit_groups VALUES ('Voleibol', 55.00);
INSERT INTO public.equipment_kit_items VALUES ('Futsal', '10000000-0000-0000-0000-000000000005');
INSERT INTO public.equipment_kit_items VALUES ('Futsal', '10000000-0000-0000-0000-000000000004');
INSERT INTO public.equipment_kit_items VALUES ('Futsal', '10000000-0000-0000-0000-000000000003');
INSERT INTO public.equipment_kit_items VALUES ('Futsal', '10000000-0000-0000-0000-000000000002');
INSERT INTO public.equipment_kit_items VALUES ('Futsal', '10000000-0000-0000-0000-000000000001');
INSERT INTO public.equipment_kit_items VALUES ('Voleibol', '10000000-0000-0000-0000-000000000008');
INSERT INTO public.equipment_kit_items VALUES ('Voleibol', '10000000-0000-0000-0000-000000000007');
INSERT INTO public.equipment_kit_items VALUES ('Voleibol', '10000000-0000-0000-0000-000000000006');
INSERT INTO public.financial_categories VALUES ('20000000-0000-0000-0000-000000000001', 'Aluguer de pavilhão', 'REVENUE', '2026-11-07 00:13:38.893105+00', '2026-11-07 00:13:38.893105+00', NULL);
INSERT INTO public.financial_categories VALUES ('20000000-0000-0000-0000-000000000002', 'Festas de aniversário', 'REVENUE', '2026-11-07 00:13:38.893105+00', '2026-11-07 00:13:38.893105+00', NULL);
INSERT INTO public.financial_categories VALUES ('20000000-0000-0000-0000-000000000003', 'Manutenção', 'COST', '2026-11-07 00:13:38.893105+00', '2026-11-07 00:13:38.893105+00', NULL);
INSERT INTO public.financial_categories VALUES ('20000000-0000-0000-0000-000000000004', 'Material', 'COST', '2026-11-07 00:13:38.893105+00', '2026-11-07 00:13:38.893105+00', NULL);
INSERT INTO public.financial_categories VALUES ('20000000-0000-0000-0000-000000000005', 'Honorários', 'COST', '2026-11-07 00:13:38.893105+00', '2026-11-07 00:13:38.893105+00', 'HONORARIOS');
INSERT INTO public.financial_categories VALUES ('1aaab0d4-0140-4934-ba33-0b97891729d4', 'Férias Desportivas', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'FERIAS_DESPORTIVAS');
INSERT INTO public.financial_categories VALUES ('c17d180f-89b0-45d8-81cb-a52566b2ec56', 'Colónias', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'COLONIAS');
INSERT INTO public.financial_categories VALUES ('4c4d5921-6e1a-44ff-b5be-8ebd2f9cb0ed', 'Seguro', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'INSURANCE');
INSERT INTO public.financial_categories VALUES ('5c3e5226-7085-4bd0-a6ac-f55f62e563e3', 'Taxa de Inscrição', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'ENROLLMENT_FEE');
INSERT INTO public.financial_categories VALUES ('7c4181a8-d4cf-491e-b109-0aad1ba6631d', 'Mensalidades', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'MONTHLY_FEE');
INSERT INTO public.financial_categories VALUES ('b4601d3c-e0ed-4b69-a0c1-72c81d794cb2', 'Equipamento', 'REVENUE', '2026-11-07 00:13:42.050324+00', '2026-11-07 00:13:42.050324+00', 'EQUIPMENT');
INSERT INTO public.locations VALUES ('Pavilhão');
INSERT INTO public.locations VALUES ('Ginásio Pequeno');
INSERT INTO public.locations VALUES ('Campo da Rampa');
INSERT INTO public.locations VALUES ('Bosque');
INSERT INTO public.locations VALUES ('Sala ADCCA');
INSERT INTO public.locations VALUES ('Sala Xadrez');
INSERT INTO public.locations VALUES ('Piscina das Termas');
INSERT INTO public.metric_definitions VALUES ('39a8a62b-f325-477f-b14f-5f7618e117b5', 'PESO', 'Peso', 'kg', false, 'WEIGHT', true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('50d9169f-2606-4843-ad51-bd93d78048a8', 'ALTURA', 'Altura', 'cm', false, 'HEIGHT', true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('e987da07-45de-4a6d-81c5-5af62cf780ad', 'SPRINT_5', 'Sprint 5 m', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('e2778a0d-8679-44c2-91ab-4e460a60317e', 'SPRINT_10', 'Sprint 10 m', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('11dd1bf3-4323-4631-b8b7-df342a734009', 'SPRINT_20', 'Sprint 20 m', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('f6bd8ef1-4261-4753-9147-0fe7616402ae', 'CMJ', 'Salto vertical (CMJ)', 'cm', true, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('35e79715-db8f-46fe-8315-76ae178daf06', 'SALTO_HORIZONTAL', 'Salto horizontal', 'cm', true, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('38a3f441-497e-419f-a3a9-ee3e7bf5f0eb', 'T505', 'Teste 505', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('97adb52e-59fd-4235-822b-a3ea6b6b452f', 'RSA_MELHOR', 'RSA 6x20 m, melhor', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('f8699e5c-fe19-4840-8891-e6957b4e324f', 'RSA_MEDIA', 'RSA 6x20 m, média', 's', false, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('7048feb5-d63f-46c9-a9a0-c71455857a22', 'YOYO_IR1', 'Yo-Yo IR1', 'm', true, NULL, true, NULL, '2026-11-07 00:13:41.503138+00', '2026-11-07 00:13:41.503138+00');
INSERT INTO public.metric_definitions VALUES ('87376b81-065c-4d98-8a13-fbde06c08621', 'FIET', 'FIET', 'm', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('41697fe9-4e82-4e63-9a53-9ae0d87c46cf', 'RSA_DECREMENTO', 'RSA 6x20 m, decréscimo', '%', false, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('37f94f79-9a06-4dee-89b9-870de7a0f16e', 'T505_ESQ', 'Teste 505, viragem à esquerda', 's', false, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('8cf56198-f0ff-46ea-a75f-49cfd8e60fed', 'T505_DIR', 'Teste 505, viragem à direita', 's', false, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('7e2f504f-15b0-4094-8347-56c926f12d9d', 'KTK', 'KTK', 'pontos', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('1759ddef-a297-447d-811e-7fd32a981965', 'KTK_SALTOS', 'KTK, saltos laterais', 'saltos', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('fa9180dd-01e4-4755-b6b0-d9b1e2c6002b', 'PRANCHA', 'Prancha', 's', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('6d9540fa-5a91-474c-905d-9e76d5404d5b', 'FLEXOES', 'Flexões', 'repetições', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('ae2b4784-0dde-4f02-a50e-fd688afd78fd', 'EQUILIBRIO', 'Equilíbrio num pé', 's', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('bd664f57-1e0a-4f45-8c0d-24b24d6090eb', 'ATERRAGEM', 'Aterragem', 'nível', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('d920f855-9719-47e7-b97a-691a208da943', 'GR_POSTE_A_POSTE', 'GR, poste a poste', 's', false, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('f28ab360-88dd-4813-8ce6-9e85ed80a060', 'GR_ABERTURA', 'GR, abertura lateral', 'cm', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('89b645e6-7ec2-4f7b-9bf1-ea34676b3f74', 'GR_LANCAMENTO_CURTO', 'GR, lançamento até 10 m', 'acertos', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('8ee6766d-7f6f-4e79-bb54-ddd919f97d35', 'GR_LANCAMENTO_MEDIO', 'GR, lançamento 10 a 25 m', 'acertos', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.metric_definitions VALUES ('6868975d-29a1-4c4f-87a7-f83f7469c909', 'GR_LANCAMENTO_LONGO', 'GR, lançamento acima de 25 m', 'acertos', true, NULL, true, NULL, '2026-11-07 00:13:44.123732+00', '2026-11-07 00:13:44.123732+00');
INSERT INTO public.programs VALUES ('Regular');
INSERT INTO public.programs VALUES ('Hoopi');
INSERT INTO public.referencial_actions VALUES ('IO_PASSE', 'Passe', 'INDIVIDUAL_OFFENSIVE', 1);
INSERT INTO public.referencial_actions VALUES ('IO_RECECAO', 'Receção', 'INDIVIDUAL_OFFENSIVE', 2);
INSERT INTO public.referencial_actions VALUES ('IO_CONDUCAO', 'Condução', 'INDIVIDUAL_OFFENSIVE', 3);
INSERT INTO public.referencial_actions VALUES ('IO_DRIBLE', 'Drible', 'INDIVIDUAL_OFFENSIVE', 4);
INSERT INTO public.referencial_actions VALUES ('IO_REMATE', 'Remate', 'INDIVIDUAL_OFFENSIVE', 5);
INSERT INTO public.referencial_actions VALUES ('IO_DESMARCACAO', 'Desmarcação', 'INDIVIDUAL_OFFENSIVE', 6);
INSERT INTO public.referencial_actions VALUES ('IO_SIMULACAO', 'Simulação', 'INDIVIDUAL_OFFENSIVE', 7);
INSERT INTO public.referencial_actions VALUES ('IO_BLOQUEIOS', 'Bloqueios', 'INDIVIDUAL_OFFENSIVE', 8);
INSERT INTO public.referencial_actions VALUES ('IO_ORIENTACAO_CORPORAL', 'Orientação corporal (ombros)', 'INDIVIDUAL_OFFENSIVE', 9);
INSERT INTO public.referencial_actions VALUES ('IO_DOMINIO_ESPACO', 'Domínio do espaço (com e sem bola)', 'INDIVIDUAL_OFFENSIVE', 10);
INSERT INTO public.referencial_actions VALUES ('IO_TEMPORIZACAO', 'Temporização', 'INDIVIDUAL_OFFENSIVE', 11);
INSERT INTO public.referencial_actions VALUES ('ID_POSICAO_BASE', 'Posição base', 'INDIVIDUAL_DEFENSIVE', 12);
INSERT INTO public.referencial_actions VALUES ('ID_MARCACAO', 'Marcação', 'INDIVIDUAL_DEFENSIVE', 13);
INSERT INTO public.referencial_actions VALUES ('ID_DESARME', 'Desarme', 'INDIVIDUAL_DEFENSIVE', 14);
INSERT INTO public.referencial_actions VALUES ('ID_INTERCECAO', 'Interceção', 'INDIVIDUAL_DEFENSIVE', 15);
INSERT INTO public.referencial_actions VALUES ('ID_ORIENTACAO_CORPORAL', 'Orientação corporal (apoios)', 'INDIVIDUAL_DEFENSIVE', 16);
INSERT INTO public.referencial_actions VALUES ('ID_DOMINIO_ESPACO', 'Domínio do espaço sem bola', 'INDIVIDUAL_DEFENSIVE', 17);
INSERT INTO public.referencial_actions VALUES ('ID_TEMPORIZACAO', 'Temporização', 'INDIVIDUAL_DEFENSIVE', 18);
INSERT INTO public.referencial_actions VALUES ('CO_QUEBRA', 'Quebra', 'COLLECTIVE_OFFENSIVE', 19);
INSERT INTO public.referencial_actions VALUES ('CO_TABELA', 'Tabela', 'COLLECTIVE_OFFENSIVE', 20);
INSERT INTO public.referencial_actions VALUES ('CO_PARALELA', 'Paralela', 'COLLECTIVE_OFFENSIVE', 21);
INSERT INTO public.referencial_actions VALUES ('CO_DIAGONAL', 'Diagonal', 'COLLECTIVE_OFFENSIVE', 22);
INSERT INTO public.referencial_actions VALUES ('CO_SOBREPOSICAO', 'Sobreposição', 'COLLECTIVE_OFFENSIVE', 23);
INSERT INTO public.referencial_actions VALUES ('CO_BLOQUEIOS', 'Bloqueios', 'COLLECTIVE_OFFENSIVE', 24);
INSERT INTO public.referencial_actions VALUES ('CD_TROCAS', 'Trocas', 'COLLECTIVE_DEFENSIVE', 25);
INSERT INTO public.referencial_actions VALUES ('CD_SALTOS', 'Saltos', 'COLLECTIVE_DEFENSIVE', 26);
INSERT INTO public.referencial_actions VALUES ('CD_DOBRAS', 'Dobras', 'COLLECTIVE_DEFENSIVE', 27);
INSERT INTO public.referencial_actions VALUES ('CC_SISTEMAS', 'Sistemas de jogo', 'COLLECTIVE_COMPLEX', 28);
INSERT INTO public.referencial_actions VALUES ('CC_CIRCULACOES', 'Circulações táticas', 'COLLECTIVE_COMPLEX', 29);
INSERT INTO public.referencial_actions VALUES ('CC_ESQUEMAS', 'Esquemas táticos', 'COLLECTIVE_COMPLEX', 30);
INSERT INTO public.referencial_actions VALUES ('CC_TAREFAS', 'Tarefas e funções', 'COLLECTIVE_COMPLEX', 31);
INSERT INTO public.referencial_actions VALUES ('GR_POSICAO_BASE', 'Posição base', 'GOALKEEPER', 32);
INSERT INTO public.referencial_actions VALUES ('GR_DESLOCAMENTOS', 'Deslocamentos', 'GOALKEEPER', 33);
INSERT INTO public.referencial_actions VALUES ('GR_DEFESAS', 'Defesas', 'GOALKEEPER', 34);
INSERT INTO public.referencial_actions VALUES ('GR_FIGURAS', 'Figuras de bloqueio', 'GOALKEEPER', 35);
INSERT INTO public.referencial_actions VALUES ('GR_SAIDAS', '1x1 e saídas', 'GOALKEEPER', 36);
INSERT INTO public.referencial_actions VALUES ('GR_REPOSICAO', 'Reposição', 'GOALKEEPER', 37);
INSERT INTO public.referencial_actions VALUES ('GR_JOGO_PES', 'Jogo de pés', 'GOALKEEPER', 38);
INSERT INTO public.referencial_actions VALUES ('GR_AVANCADO', 'GR avançado', 'GOALKEEPER', 39);
INSERT INTO public.referencial_fundamentos VALUES ('OF_CAMPO_VISUAL', 'Domínio do campo visual', NULL, 'OFFENSIVE', 1);
INSERT INTO public.referencial_fundamentos VALUES ('OF_ORIENTACAO_CORPORAL', 'Orientação corporal', 'Tronco, ombros e apoios', 'OFFENSIVE', 2);
INSERT INTO public.referencial_fundamentos VALUES ('OF_ESPACO_COM_BOLA', 'Controlo e domínio do espaço', 'Eu com bola + adversário', 'OFFENSIVE', 3);
INSERT INTO public.referencial_fundamentos VALUES ('OF_LATERALIDADE', 'Lateralidade', NULL, 'OFFENSIVE', 4);
INSERT INTO public.referencial_fundamentos VALUES ('OF_FIXAR_DEFENSOR', 'Fixar o defensor', NULL, 'OFFENSIVE', 5);
INSERT INTO public.referencial_fundamentos VALUES ('OF_INVERTER_ORIENTACAO', 'Inverter/alterar orientação do jogo', NULL, 'OFFENSIVE', 6);
INSERT INTO public.referencial_fundamentos VALUES ('OF_TEMPORIZACAO', 'Temporização', NULL, 'OFFENSIVE', 7);
INSERT INTO public.referencial_fundamentos VALUES ('OF_JOGAR_SEM_BOLA', 'Jogar sem bola', 'Desmarcação apoio/rutura', 'OFFENSIVE', 8);
INSERT INTO public.referencial_fundamentos VALUES ('OF_ESPACO_SEM_BOLA', 'Domínio do espaço/tempo', 'Eu sem bola + adversário', 'OFFENSIVE', 9);
INSERT INTO public.referencial_fundamentos VALUES ('OF_OPCAO_PASSE', 'Ser opção de passe', 'Apoio/segurança/profundidade', 'OFFENSIVE', 10);
INSERT INTO public.referencial_fundamentos VALUES ('OF_FINTAS', 'Fintas / criar espaço', NULL, 'OFFENSIVE', 11);
INSERT INTO public.referencial_fundamentos VALUES ('OF_BLOQUEIOS', 'Bloqueios', NULL, 'OFFENSIVE', 12);
INSERT INTO public.referencial_fundamentos VALUES ('DE_ORIENTACAO_CORPORAL', 'Orientação corporal', 'Tronco, ombros e apoios', 'DEFENSIVE', 13);
INSERT INTO public.referencial_fundamentos VALUES ('DE_MARCACAO', 'Marcação / lateralidade', NULL, 'DEFENSIVE', 14);
INSERT INTO public.referencial_fundamentos VALUES ('DE_DISTANCIA_SEGURANCA', 'Distância de segurança', 'Domínio do espaço: eu + adversário com bola', 'DEFENSIVE', 15);
INSERT INTO public.referencial_fundamentos VALUES ('DE_PRESSAO_BOLA', 'Pressão na bola', 'Bola referenciada vs bola pressionada', 'DEFENSIVE', 16);
INSERT INTO public.referencial_fundamentos VALUES ('DE_TEMPORIZACAO', 'Temporização', NULL, 'DEFENSIVE', 17);
INSERT INTO public.referencial_fundamentos VALUES ('DE_CAMPO_VISUAL', 'Domínio do campo visual', 'Rodar a cabeça', 'DEFENSIVE', 18);
INSERT INTO public.referencial_fundamentos VALUES ('DE_SALTOS_TROCAS', 'Saltos de marcação, trocas e 2x1 na bola', NULL, 'DEFENSIVE', 19);
INSERT INTO public.referencial_fundamentos VALUES ('DE_FLUTUACAO', 'Flutuação posicional', 'Antecipação cognitiva, vigilância', 'DEFENSIVE', 20);
INSERT INTO public.referencial_fundamentos VALUES ('DE_CORTAR_LINHAS', 'Cortar linhas de passe', 'Domínio do espaço: eu + adversário + linha de passe', 'DEFENSIVE', 21);
INSERT INTO public.referencial_fundamentos VALUES ('DE_COOPERACAO', 'Cooperação', NULL, 'DEFENSIVE', 22);
INSERT INTO public.referencial_fundamentos VALUES ('DE_ACOMPANHAMENTO', 'Acompanhamento', 'Virar o corpo para dominar par e bola', 'DEFENSIVE', 23);
INSERT INTO public.referencial_fundamentos VALUES ('DE_RETORNO', 'Retorno', NULL, 'DEFENSIVE', 24);
INSERT INTO public.referencial_moments VALUES ('ORGANIZACAO_OFENSIVA', 'Organização ofensiva', 1);
INSERT INTO public.referencial_moments VALUES ('ORGANIZACAO_DEFENSIVA', 'Organização defensiva', 2);
INSERT INTO public.referencial_moments VALUES ('TRANSICAO_ATAQUE_DEFESA', 'Transição ataque-defesa', 3);
INSERT INTO public.referencial_moments VALUES ('TRANSICAO_DEFESA_ATAQUE', 'Transição defesa-ataque', 4);
INSERT INTO public.referencial_moments VALUES ('ESQUEMAS_TATICOS', 'Esquemas táticos', 5);
INSERT INTO public.referencial_moments VALUES ('SITUACOES_ESPECIAIS', 'Situações especiais', 6);
INSERT INTO public.referencial_moments VALUES ('GUARDA_REDES', 'Guarda-redes', 7);
INSERT INTO public.referencial_principles VALUES ('PROGRESSAO', 'Progressão', 'OFFENSIVE', 'BASICO', 1);
INSERT INTO public.referencial_principles VALUES ('COBERTURA_OFENSIVA', 'Cobertura ofensiva', 'OFFENSIVE', 'BASICO', 2);
INSERT INTO public.referencial_principles VALUES ('MOBILIDADE_ESPACO', 'Mobilidade no espaço', 'OFFENSIVE', 'INTERMEDIARIO', 3);
INSERT INTO public.referencial_principles VALUES ('CONTENCAO', 'Contenção', 'DEFENSIVE', 'BASICO', 4);
INSERT INTO public.referencial_principles VALUES ('COBERTURA_DEFENSIVA', 'Cobertura defensiva', 'DEFENSIVE', 'ELEMENTAR', 5);
INSERT INTO public.referencial_principles VALUES ('EQUILIBRIO_ESPACO', 'Equilíbrio no espaço', 'DEFENSIVE', 'INTERMEDIARIO', 6);
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_CAMPO_VISUAL');
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_ORIENTACAO_CORPORAL');
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_ESPACO_COM_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_LATERALIDADE');
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_FIXAR_DEFENSOR');
INSERT INTO public.referencial_principle_fundamentos VALUES ('PROGRESSAO', 'OF_INVERTER_ORIENTACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_OFENSIVA', 'OF_TEMPORIZACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_OFENSIVA', 'OF_JOGAR_SEM_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_OFENSIVA', 'OF_ESPACO_SEM_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_OFENSIVA', 'OF_OPCAO_PASSE');
INSERT INTO public.referencial_principle_fundamentos VALUES ('MOBILIDADE_ESPACO', 'OF_FINTAS');
INSERT INTO public.referencial_principle_fundamentos VALUES ('MOBILIDADE_ESPACO', 'OF_JOGAR_SEM_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('MOBILIDADE_ESPACO', 'OF_ESPACO_SEM_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('MOBILIDADE_ESPACO', 'OF_BLOQUEIOS');
INSERT INTO public.referencial_principle_fundamentos VALUES ('MOBILIDADE_ESPACO', 'OF_OPCAO_PASSE');
INSERT INTO public.referencial_principle_fundamentos VALUES ('CONTENCAO', 'DE_ORIENTACAO_CORPORAL');
INSERT INTO public.referencial_principle_fundamentos VALUES ('CONTENCAO', 'DE_MARCACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('CONTENCAO', 'DE_DISTANCIA_SEGURANCA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('CONTENCAO', 'DE_PRESSAO_BOLA');
INSERT INTO public.referencial_principle_fundamentos VALUES ('CONTENCAO', 'DE_TEMPORIZACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_DEFENSIVA', 'DE_CAMPO_VISUAL');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_DEFENSIVA', 'DE_SALTOS_TROCAS');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_DEFENSIVA', 'DE_CORTAR_LINHAS');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_DEFENSIVA', 'DE_FLUTUACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('COBERTURA_DEFENSIVA', 'DE_COOPERACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('EQUILIBRIO_ESPACO', 'DE_CAMPO_VISUAL');
INSERT INTO public.referencial_principle_fundamentos VALUES ('EQUILIBRIO_ESPACO', 'DE_SALTOS_TROCAS');
INSERT INTO public.referencial_principle_fundamentos VALUES ('EQUILIBRIO_ESPACO', 'DE_ACOMPANHAMENTO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('EQUILIBRIO_ESPACO', 'DE_FLUTUACAO');
INSERT INTO public.referencial_principle_fundamentos VALUES ('EQUILIBRIO_ESPACO', 'DE_RETORNO');
INSERT INTO public.sports VALUES ('Futsal');
INSERT INTO public.sports VALUES ('Voleibol');
INSERT INTO public.sports VALUES ('Xadrez');
INSERT INTO public.sports VALUES ('Dança Criativa');
INSERT INTO public.sports VALUES ('Ginástica');
INSERT INTO public.sports VALUES ('Adaptação ao Meio Aquático');
INSERT INTO public.sports VALUES ('Patinagem');
INSERT INTO public.sports VALUES ('Ténis');
INSERT INTO public.sports VALUES ('Karaté');
INSERT INTO public.sports VALUES ('Prolongamento');
