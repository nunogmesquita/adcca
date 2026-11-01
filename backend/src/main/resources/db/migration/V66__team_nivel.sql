-- The team's nível de desempenho when the coach changes it. Null follows the escalão.
ALTER TABLE teams
    ADD COLUMN nivel VARCHAR(20) CHECK (nivel IN ('BASICO', 'ELEMENTAR', 'INTERMEDIARIO', 'ESPECIALIZACAO'));
