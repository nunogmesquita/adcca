-- Ofícios: documents written in the admin and printed on the association's letterhead.
-- A template holds recurring text with typed {{blanks}}; a letter copies it when created.

CREATE TABLE letter_templates (
    id uuid NOT NULL PRIMARY KEY,
    name character varying(200) NOT NULL,
    description character varying(500),
    subject character varying(300),
    recipient text,
    body_html text NOT NULL DEFAULT '',
    closing character varying(300),
    signer_name character varying(200),
    signer_role character varying(200),
    show_recipient boolean NOT NULL DEFAULT true,
    show_date boolean NOT NULL DEFAULT true,
    show_subject boolean NOT NULL DEFAULT true,
    show_closing boolean NOT NULL DEFAULT true,
    show_signature boolean NOT NULL DEFAULT true,
    fields jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

CREATE TABLE letters (
    id uuid NOT NULL PRIMARY KEY,
    template_id uuid REFERENCES letter_templates (id) ON DELETE SET NULL,
    status character varying(20) NOT NULL DEFAULT 'DRAFT',
    letter_date date NOT NULL,
    issued_at timestamp with time zone,
    subject character varying(300),
    recipient text,
    body_html text NOT NULL DEFAULT '',
    closing character varying(300),
    signer_name character varying(200),
    signer_role character varying(200),
    show_recipient boolean NOT NULL DEFAULT true,
    show_date boolean NOT NULL DEFAULT true,
    show_subject boolean NOT NULL DEFAULT true,
    show_closing boolean NOT NULL DEFAULT true,
    show_signature boolean NOT NULL DEFAULT true,
    fields jsonb NOT NULL DEFAULT '[]'::jsonb,
    field_values jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT letters_status_check CHECK (status IN ('DRAFT', 'ISSUED'))
);

CREATE INDEX letters_template_id_idx ON letters (template_id);

-- Who signs a new ofício unless the template or the document says otherwise.
ALTER TABLE association_settings
    ADD COLUMN letter_signer_name character varying(200) NOT NULL DEFAULT '',
    ADD COLUMN letter_signer_role character varying(200) NOT NULL DEFAULT 'Presidente da Direção';
