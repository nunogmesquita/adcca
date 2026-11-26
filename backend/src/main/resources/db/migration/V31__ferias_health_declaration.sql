-- When the guardian declared, on the public form, that the child is fit for sport and has no
-- contraindications. Null for enrolments made by the club or before the declaration existed.
ALTER TABLE ferias_desportivas_enrollments ADD COLUMN health_declared_at timestamp with time zone;
