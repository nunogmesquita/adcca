-- A player's position on a team (futsal: GR, Fixo, Ala, Universal, Pivot).
ALTER TABLE team_athletes ADD COLUMN position VARCHAR(10);

-- What each member of a team's technical staff does there. A person can hold several functions;
-- "OUTRO" carries a free label. Rows go when the person leaves the team.
CREATE TABLE team_staff_functions (
    team_id        UUID        NOT NULL,
    coach_id       UUID        NOT NULL,
    staff_function VARCHAR(30) NOT NULL,
    label          VARCHAR(60),
    PRIMARY KEY (team_id, coach_id, staff_function),
    FOREIGN KEY (team_id, coach_id) REFERENCES team_coaches (team_id, coach_id) ON DELETE CASCADE
);

-- Every current member starts as an assistant coach, so nobody is listed without a function.
INSERT INTO team_staff_functions (team_id, coach_id, staff_function)
SELECT team_id, coach_id, 'TREINADOR_ADJUNTO' FROM team_coaches;
