-- Coach model: one full name instead of given and family name.
ALTER TABLE coaches ADD COLUMN full_name VARCHAR(255);
UPDATE coaches SET full_name = name;
ALTER TABLE coaches
    ALTER COLUMN full_name SET NOT NULL,
    DROP COLUMN given_name,
    DROP COLUMN family_name;

-- Where the club pays the coach; optional, stored without spaces.
ALTER TABLE coaches ADD COLUMN iban VARCHAR(25);

-- The TPTD has a grade (Grau I-IV) instead of expiry dates; the UEFA licence keeps its grade and
-- number. Nobody is warned about licence expiry any more, so the dates go.
ALTER TABLE coaches
    ADD COLUMN tptd_grade VARCHAR(10),
    DROP COLUMN tptd_valid_until,
    DROP COLUMN uefa_valid_until;

-- A STAFF person (no login) holds a set of roles; their functions on teams must be among them.
-- OUTRO carries a free label. Existing STAFF keep the roles they already have on teams.
CREATE TABLE coach_staff_roles (
    coach_id UUID        NOT NULL REFERENCES coaches (id) ON DELETE CASCADE,
    role     VARCHAR(30) NOT NULL,
    label    VARCHAR(60),
    PRIMARY KEY (coach_id, role)
);

INSERT INTO coach_staff_roles (coach_id, role, label)
SELECT DISTINCT ON (f.coach_id, f.staff_function) f.coach_id, f.staff_function, f.label
FROM team_staff_functions f
JOIN coaches c ON c.id = f.coach_id
WHERE c.kind = 'STAFF'
  AND f.staff_function IN ('DELEGADO', 'FISIOTERAPEUTA', 'ENFERMEIRO', 'TREINADOR_ADJUNTO', 'TREINADOR_GR', 'OUTRO');
