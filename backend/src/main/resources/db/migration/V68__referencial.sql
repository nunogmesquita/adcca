-- The Referencial: the futsal vocabulary every exercise, session and match event points to. It comes
-- from the coaching course, so it changes by migration, never in the app.
CREATE TABLE referencial_moments (
    code     VARCHAR(40)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    position INTEGER      NOT NULL
);

CREATE TABLE referencial_principles (
    code     VARCHAR(40)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    side     VARCHAR(10)  NOT NULL CHECK (side IN ('OFFENSIVE', 'DEFENSIVE')),
    -- The first nível de desempenho the principle is taught at.
    nivel    VARCHAR(20)  NOT NULL CHECK (nivel IN ('BASICO', 'ELEMENTAR', 'INTERMEDIARIO', 'ESPECIALIZACAO')),
    position INTEGER      NOT NULL
);

CREATE TABLE referencial_fundamentos (
    code     VARCHAR(40)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    detail   VARCHAR(150),
    side     VARCHAR(10)  NOT NULL CHECK (side IN ('OFFENSIVE', 'DEFENSIVE')),
    position INTEGER      NOT NULL
);

-- A fundamento can serve more than one principle.
CREATE TABLE referencial_principle_fundamentos (
    principle_code VARCHAR(40) NOT NULL REFERENCES referencial_principles (code),
    fundamento_code VARCHAR(40) NOT NULL REFERENCES referencial_fundamentos (code),
    PRIMARY KEY (principle_code, fundamento_code)
);

CREATE TABLE referencial_actions (
    code     VARCHAR(40)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    grouping VARCHAR(40)  NOT NULL CHECK (grouping IN (
        'INDIVIDUAL_OFFENSIVE', 'INDIVIDUAL_DEFENSIVE', 'COLLECTIVE_OFFENSIVE', 'COLLECTIVE_DEFENSIVE',
        'COLLECTIVE_COMPLEX', 'GOALKEEPER'
    )),
    position INTEGER      NOT NULL
);

INSERT INTO referencial_moments (code, name, position) VALUES
    ('ORGANIZACAO_OFENSIVA', 'Organização ofensiva', 1),
    ('ORGANIZACAO_DEFENSIVA', 'Organização defensiva', 2),
    ('TRANSICAO_ATAQUE_DEFESA', 'Transição ataque-defesa', 3),
    ('TRANSICAO_DEFESA_ATAQUE', 'Transição defesa-ataque', 4),
    ('ESQUEMAS_TATICOS', 'Esquemas táticos', 5),
    ('SITUACOES_ESPECIAIS', 'Situações especiais', 6),
    ('GUARDA_REDES', 'Guarda-redes', 7);

INSERT INTO referencial_principles (code, name, side, nivel, position) VALUES
    ('PROGRESSAO', 'Progressão', 'OFFENSIVE', 'BASICO', 1),
    ('COBERTURA_OFENSIVA', 'Cobertura ofensiva', 'OFFENSIVE', 'BASICO', 2),
    ('MOBILIDADE_ESPACO', 'Mobilidade no espaço', 'OFFENSIVE', 'INTERMEDIARIO', 3),
    ('CONTENCAO', 'Contenção', 'DEFENSIVE', 'BASICO', 4),
    ('COBERTURA_DEFENSIVA', 'Cobertura defensiva', 'DEFENSIVE', 'ELEMENTAR', 5),
    ('EQUILIBRIO_ESPACO', 'Equilíbrio no espaço', 'DEFENSIVE', 'INTERMEDIARIO', 6);

INSERT INTO referencial_fundamentos (code, name, detail, side, position) VALUES
    ('OF_CAMPO_VISUAL', 'Domínio do campo visual', NULL, 'OFFENSIVE', 1),
    ('OF_ORIENTACAO_CORPORAL', 'Orientação corporal', 'Tronco, ombros e apoios', 'OFFENSIVE', 2),
    ('OF_ESPACO_COM_BOLA', 'Controlo e domínio do espaço', 'Eu com bola + adversário', 'OFFENSIVE', 3),
    ('OF_LATERALIDADE', 'Lateralidade', NULL, 'OFFENSIVE', 4),
    ('OF_FIXAR_DEFENSOR', 'Fixar o defensor', NULL, 'OFFENSIVE', 5),
    ('OF_INVERTER_ORIENTACAO', 'Inverter/alterar orientação do jogo', NULL, 'OFFENSIVE', 6),
    ('OF_TEMPORIZACAO', 'Temporização', NULL, 'OFFENSIVE', 7),
    ('OF_JOGAR_SEM_BOLA', 'Jogar sem bola', 'Desmarcação apoio/rutura', 'OFFENSIVE', 8),
    ('OF_ESPACO_SEM_BOLA', 'Domínio do espaço/tempo', 'Eu sem bola + adversário', 'OFFENSIVE', 9),
    ('OF_OPCAO_PASSE', 'Ser opção de passe', 'Apoio/segurança/profundidade', 'OFFENSIVE', 10),
    ('OF_FINTAS', 'Fintas / criar espaço', NULL, 'OFFENSIVE', 11),
    ('OF_BLOQUEIOS', 'Bloqueios', NULL, 'OFFENSIVE', 12),
    ('DE_ORIENTACAO_CORPORAL', 'Orientação corporal', 'Tronco, ombros e apoios', 'DEFENSIVE', 13),
    ('DE_MARCACAO', 'Marcação / lateralidade', NULL, 'DEFENSIVE', 14),
    ('DE_DISTANCIA_SEGURANCA', 'Distância de segurança', 'Domínio do espaço: eu + adversário com bola', 'DEFENSIVE', 15),
    ('DE_PRESSAO_BOLA', 'Pressão na bola', 'Bola referenciada vs bola pressionada', 'DEFENSIVE', 16),
    ('DE_TEMPORIZACAO', 'Temporização', NULL, 'DEFENSIVE', 17),
    ('DE_CAMPO_VISUAL', 'Domínio do campo visual', 'Rodar a cabeça', 'DEFENSIVE', 18),
    ('DE_SALTOS_TROCAS', 'Saltos de marcação, trocas e 2x1 na bola', NULL, 'DEFENSIVE', 19),
    ('DE_FLUTUACAO', 'Flutuação posicional', 'Antecipação cognitiva, vigilância', 'DEFENSIVE', 20),
    ('DE_CORTAR_LINHAS', 'Cortar linhas de passe', 'Domínio do espaço: eu + adversário + linha de passe', 'DEFENSIVE', 21),
    ('DE_COOPERACAO', 'Cooperação', NULL, 'DEFENSIVE', 22),
    ('DE_ACOMPANHAMENTO', 'Acompanhamento', 'Virar o corpo para dominar par e bola', 'DEFENSIVE', 23),
    ('DE_RETORNO', 'Retorno', NULL, 'DEFENSIVE', 24);

INSERT INTO referencial_principle_fundamentos (principle_code, fundamento_code) VALUES
    ('PROGRESSAO', 'OF_CAMPO_VISUAL'),
    ('PROGRESSAO', 'OF_ORIENTACAO_CORPORAL'),
    ('PROGRESSAO', 'OF_ESPACO_COM_BOLA'),
    ('PROGRESSAO', 'OF_LATERALIDADE'),
    ('PROGRESSAO', 'OF_FIXAR_DEFENSOR'),
    ('PROGRESSAO', 'OF_INVERTER_ORIENTACAO'),
    ('COBERTURA_OFENSIVA', 'OF_TEMPORIZACAO'),
    ('COBERTURA_OFENSIVA', 'OF_JOGAR_SEM_BOLA'),
    ('COBERTURA_OFENSIVA', 'OF_ESPACO_SEM_BOLA'),
    ('COBERTURA_OFENSIVA', 'OF_OPCAO_PASSE'),
    ('MOBILIDADE_ESPACO', 'OF_FINTAS'),
    ('MOBILIDADE_ESPACO', 'OF_JOGAR_SEM_BOLA'),
    ('MOBILIDADE_ESPACO', 'OF_ESPACO_SEM_BOLA'),
    ('MOBILIDADE_ESPACO', 'OF_BLOQUEIOS'),
    ('MOBILIDADE_ESPACO', 'OF_OPCAO_PASSE'),
    ('CONTENCAO', 'DE_ORIENTACAO_CORPORAL'),
    ('CONTENCAO', 'DE_MARCACAO'),
    ('CONTENCAO', 'DE_DISTANCIA_SEGURANCA'),
    ('CONTENCAO', 'DE_PRESSAO_BOLA'),
    ('CONTENCAO', 'DE_TEMPORIZACAO'),
    ('COBERTURA_DEFENSIVA', 'DE_CAMPO_VISUAL'),
    ('COBERTURA_DEFENSIVA', 'DE_SALTOS_TROCAS'),
    ('COBERTURA_DEFENSIVA', 'DE_CORTAR_LINHAS'),
    ('COBERTURA_DEFENSIVA', 'DE_FLUTUACAO'),
    ('COBERTURA_DEFENSIVA', 'DE_COOPERACAO'),
    ('EQUILIBRIO_ESPACO', 'DE_CAMPO_VISUAL'),
    ('EQUILIBRIO_ESPACO', 'DE_SALTOS_TROCAS'),
    ('EQUILIBRIO_ESPACO', 'DE_ACOMPANHAMENTO'),
    ('EQUILIBRIO_ESPACO', 'DE_FLUTUACAO'),
    ('EQUILIBRIO_ESPACO', 'DE_RETORNO');

INSERT INTO referencial_actions (code, name, grouping, position) VALUES
    ('IO_PASSE', 'Passe', 'INDIVIDUAL_OFFENSIVE', 1),
    ('IO_RECECAO', 'Receção', 'INDIVIDUAL_OFFENSIVE', 2),
    ('IO_CONDUCAO', 'Condução', 'INDIVIDUAL_OFFENSIVE', 3),
    ('IO_DRIBLE', 'Drible', 'INDIVIDUAL_OFFENSIVE', 4),
    ('IO_REMATE', 'Remate', 'INDIVIDUAL_OFFENSIVE', 5),
    ('IO_DESMARCACAO', 'Desmarcação', 'INDIVIDUAL_OFFENSIVE', 6),
    ('IO_SIMULACAO', 'Simulação', 'INDIVIDUAL_OFFENSIVE', 7),
    ('IO_BLOQUEIOS', 'Bloqueios', 'INDIVIDUAL_OFFENSIVE', 8),
    ('IO_ORIENTACAO_CORPORAL', 'Orientação corporal (ombros)', 'INDIVIDUAL_OFFENSIVE', 9),
    ('IO_DOMINIO_ESPACO', 'Domínio do espaço (com e sem bola)', 'INDIVIDUAL_OFFENSIVE', 10),
    ('IO_TEMPORIZACAO', 'Temporização', 'INDIVIDUAL_OFFENSIVE', 11),
    ('ID_POSICAO_BASE', 'Posição base', 'INDIVIDUAL_DEFENSIVE', 12),
    ('ID_MARCACAO', 'Marcação', 'INDIVIDUAL_DEFENSIVE', 13),
    ('ID_DESARME', 'Desarme', 'INDIVIDUAL_DEFENSIVE', 14),
    ('ID_INTERCECAO', 'Interceção', 'INDIVIDUAL_DEFENSIVE', 15),
    ('ID_ORIENTACAO_CORPORAL', 'Orientação corporal (apoios)', 'INDIVIDUAL_DEFENSIVE', 16),
    ('ID_DOMINIO_ESPACO', 'Domínio do espaço sem bola', 'INDIVIDUAL_DEFENSIVE', 17),
    ('ID_TEMPORIZACAO', 'Temporização', 'INDIVIDUAL_DEFENSIVE', 18),
    ('CO_QUEBRA', 'Quebra', 'COLLECTIVE_OFFENSIVE', 19),
    ('CO_TABELA', 'Tabela', 'COLLECTIVE_OFFENSIVE', 20),
    ('CO_PARALELA', 'Paralela', 'COLLECTIVE_OFFENSIVE', 21),
    ('CO_DIAGONAL', 'Diagonal', 'COLLECTIVE_OFFENSIVE', 22),
    ('CO_SOBREPOSICAO', 'Sobreposição', 'COLLECTIVE_OFFENSIVE', 23),
    ('CO_BLOQUEIOS', 'Bloqueios', 'COLLECTIVE_OFFENSIVE', 24),
    ('CD_TROCAS', 'Trocas', 'COLLECTIVE_DEFENSIVE', 25),
    ('CD_SALTOS', 'Saltos', 'COLLECTIVE_DEFENSIVE', 26),
    ('CD_DOBRAS', 'Dobras', 'COLLECTIVE_DEFENSIVE', 27),
    ('CC_SISTEMAS', 'Sistemas de jogo', 'COLLECTIVE_COMPLEX', 28),
    ('CC_CIRCULACOES', 'Circulações táticas', 'COLLECTIVE_COMPLEX', 29),
    ('CC_ESQUEMAS', 'Esquemas táticos', 'COLLECTIVE_COMPLEX', 30),
    ('CC_TAREFAS', 'Tarefas e funções', 'COLLECTIVE_COMPLEX', 31),
    ('GR_POSICAO_BASE', 'Posição base', 'GOALKEEPER', 32),
    ('GR_DESLOCAMENTOS', 'Deslocamentos', 'GOALKEEPER', 33),
    ('GR_DEFESAS', 'Defesas', 'GOALKEEPER', 34),
    ('GR_FIGURAS', 'Figuras de bloqueio', 'GOALKEEPER', 35),
    ('GR_SAIDAS', '1x1 e saídas', 'GOALKEEPER', 36),
    ('GR_REPOSICAO', 'Reposição', 'GOALKEEPER', 37),
    ('GR_JOGO_PES', 'Jogo de pés', 'GOALKEEPER', 38),
    ('GR_AVANCADO', 'GR avançado', 'GOALKEEPER', 39);
