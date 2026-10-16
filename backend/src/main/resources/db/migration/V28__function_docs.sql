-- "Funções de jogo" and "Funções de treino": who does what at each moment, one document per
-- team and kind. The document itself (moments, columns, cells, notes) is one JSON value because
-- it is always read and written whole.
CREATE TABLE function_docs (
    id         UUID PRIMARY KEY,
    team_id    UUID        NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    kind       VARCHAR(10) NOT NULL,
    content    JSONB       NOT NULL,
    updated_by UUID REFERENCES coaches (id) ON DELETE SET NULL,
    version    BIGINT      NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (team_id, kind)
);
