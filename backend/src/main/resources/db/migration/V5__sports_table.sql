CREATE TABLE sports (
    key VARCHAR(50) PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO sports (key, label, display_order) VALUES
    ('FUTSAL', 'Futsal', 1),
    ('VOLEIBOL', 'Voleibol', 2),
    ('XADREZ', 'Xadrez', 3),
    ('DANCA_CRIATIVA', 'Dança Criativa', 4),
    ('GINASTICA', 'Ginástica', 5),
    ('ADAPT_MEIO_AQUATICO', 'Adapt. Meio Aquático', 6),
    ('PATINAGEM', 'Patinagem', 7),
    ('TENIS', 'Ténis', 8),
    ('KARATE', 'Karaté', 9);
