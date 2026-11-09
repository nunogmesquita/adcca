-- Built-in tests for volleyball; the vertical jump (CMJ) is already there.
INSERT INTO metric_definitions (id, code, name, unit, higher_is_better, measurement_kind, builtin, created_by, created_at, updated_at)
VALUES
    (gen_random_uuid(), 'ALCANCE_PARADO', 'Alcance parado', 'cm', true, NULL, true, NULL, now(), now()),
    (gen_random_uuid(), 'ALCANCE_ATAQUE', 'Alcance no ataque', 'cm', true, NULL, true, NULL, now(), now()),
    (gen_random_uuid(), 'SALTO_BLOCO', 'Salto de bloco', 'cm', true, NULL, true, NULL, now(), now()),
    (gen_random_uuid(), 'AGILIDADE_93639', 'Agilidade 9-3-6-3-9', 's', false, NULL, true, NULL, now(), now())
ON CONFLICT (code) DO NOTHING;
