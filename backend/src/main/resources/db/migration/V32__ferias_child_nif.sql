-- The child's NIF on a Férias Desportivas enrolment: asked for a new child on the public form, taken
-- from the athlete's record for an existing athlete. Null for enrolments made before it was asked.
ALTER TABLE ferias_desportivas_enrollments ADD COLUMN child_nif character varying(9);
