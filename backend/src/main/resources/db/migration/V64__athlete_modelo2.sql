-- Whether a Futsal athlete's Modelo 2 (the federation's registration form) was handed in, each season.
CREATE TABLE athlete_modelo2 (
    id uuid PRIMARY KEY,
    athlete_id uuid NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    season varchar(20) NOT NULL,
    status varchar(16) NOT NULL CHECK (status IN ('PENDING', 'DELIVERED')),
    updated_by uuid REFERENCES coaches(id) ON DELETE SET NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT athlete_modelo2_athlete_season_key UNIQUE (athlete_id, season)
);
