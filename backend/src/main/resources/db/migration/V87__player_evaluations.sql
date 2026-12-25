-- How each futsal player behaves, twice a season, rated 1 to 5 by the club's direction for the FPF
-- certification. Performance is asked from Sub-15 up. Only admins see it. A rating not given yet is null.
CREATE TABLE player_evaluations (
    id          uuid PRIMARY KEY,
    athlete_id  uuid NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    season      varchar(20) NOT NULL,
    round       integer NOT NULL CHECK (round IN (1, 2)),
    commitment  integer CHECK (commitment BETWEEN 1 AND 5),
    respect     integer CHECK (respect BETWEEN 1 AND 5),
    teamwork    integer CHECK (teamwork BETWEEN 1 AND 5),
    autonomy    integer CHECK (autonomy BETWEEN 1 AND 5),
    performance integer CHECK (performance BETWEEN 1 AND 5),
    comment     varchar(500),
    created_at  timestamp with time zone NOT NULL,
    updated_at  timestamp with time zone NOT NULL,
    CONSTRAINT player_evaluations_athlete_season_round_key UNIQUE (athlete_id, season, round)
);
