-- The club's library of tactical moves for the Caderno Tático. A move's steps are court diagrams stored as
-- data, in metres on a 40x20 court, so they stay editable and print sharp. Every overwrite is kept as a version.
CREATE TABLE tactical_moves (
    id                UUID PRIMARY KEY,
    title             VARCHAR(120) NOT NULL,
    moment_code       VARCHAR(40)  NOT NULL,
    tactic            VARCHAR(20),
    key_points        JSONB        NOT NULL DEFAULT '[]',
    frames            JSONB        NOT NULL DEFAULT '[]',
    principles        JSONB        NOT NULL DEFAULT '[]',
    exercise_ids      JSONB        NOT NULL DEFAULT '[]',
    image_document_id UUID,
    forked_from_id    UUID REFERENCES tactical_moves (id) ON DELETE SET NULL,
    current_version   INTEGER      NOT NULL DEFAULT 1,
    created_by        UUID REFERENCES coaches (id) ON DELETE SET NULL,
    updated_by        UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ  NOT NULL,
    updated_at        TIMESTAMPTZ  NOT NULL
);

CREATE TABLE tactical_move_versions (
    id         UUID PRIMARY KEY,
    move_id    UUID        NOT NULL REFERENCES tactical_moves (id) ON DELETE CASCADE,
    version_no INTEGER     NOT NULL,
    content    JSONB       NOT NULL,
    author_id  UUID REFERENCES coaches (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (move_id, version_no)
);
