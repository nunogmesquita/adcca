-- Which of the season's three test windows a session belongs to, the session it repeats when it is a
-- retest, and how it was run: without the protocol two results can't be compared.
ALTER TABLE assessments
    ADD COLUMN test_window VARCHAR(12) CHECK (test_window IN ('PRE_SEASON', 'MID_SEASON', 'END_SEASON')),
    ADD COLUMN retest_of   UUID REFERENCES assessments (id) ON DELETE SET NULL,
    ADD COLUMN protocol    JSONB;

CREATE INDEX idx_assessments_retest_of ON assessments (retest_of);

INSERT INTO metric_definitions (id, code, name, unit, higher_is_better, measurement_kind, builtin, created_at, updated_at)
SELECT gen_random_uuid(), m.code, m.name, m.unit, m.higher, NULL, TRUE, now(), now()
FROM (VALUES
    ('FIET', 'FIET', 'm', TRUE),
    ('RSA_DECREMENTO', 'RSA 6x20 m, decréscimo', '%', FALSE),
    ('T505_ESQ', 'Teste 505, viragem à esquerda', 's', FALSE),
    ('T505_DIR', 'Teste 505, viragem à direita', 's', FALSE),
    ('KTK', 'KTK', 'pontos', TRUE),
    ('KTK_SALTOS', 'KTK, saltos laterais', 'saltos', TRUE),
    ('PRANCHA', 'Prancha', 's', TRUE),
    ('FLEXOES', 'Flexões', 'repetições', TRUE),
    ('EQUILIBRIO', 'Equilíbrio num pé', 's', TRUE),
    ('ATERRAGEM', 'Aterragem', 'nível', TRUE),
    ('GR_POSTE_A_POSTE', 'GR, poste a poste', 's', FALSE),
    ('GR_ABERTURA', 'GR, abertura lateral', 'cm', TRUE),
    ('GR_LANCAMENTO_CURTO', 'GR, lançamento até 10 m', 'acertos', TRUE),
    ('GR_LANCAMENTO_MEDIO', 'GR, lançamento 10 a 25 m', 'acertos', TRUE),
    ('GR_LANCAMENTO_LONGO', 'GR, lançamento acima de 25 m', 'acertos', TRUE)
) AS m (code, name, unit, higher);
