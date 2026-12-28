-- The 40 m sprint, for every team.
INSERT INTO metric_definitions (id, code, name, unit, higher_is_better, measurement_kind, builtin, created_by, created_at, updated_at)
VALUES (gen_random_uuid(), 'SPRINT_40', 'Sprint 40 m', 's', false, NULL, true, NULL, now(), now())
ON CONFLICT (code) DO NOTHING;
