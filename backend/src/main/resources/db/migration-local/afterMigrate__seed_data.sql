-- =============================================
-- LOCAL SEED DATA - Freely editable
-- Local development only (db/migration-local is on the local profile's Flyway locations).
--
-- A Flyway afterMigrate callback, not a versioned migration: as V1000 it sat above every real
-- migration, so each new Vn was "out of order" on an existing local database. A callback runs
-- after every migrate, so the block below seeds once, into a database without the seed season.
-- =============================================
DO $$
BEGIN
IF EXISTS (SELECT 1 FROM seasons WHERE id = 'b0000000-0000-0000-0000-000000000001') THEN
    RETURN;
END IF;

-- Seasons
INSERT INTO seasons (id, name, is_active, created_at, updated_at) VALUES
('b0000000-0000-0000-0000-000000000001', '2026/2027', TRUE, NOW(), NOW());

-- Activities 2026/2027
-- Activity convention: Each activity represents a sport+level+season offering

INSERT INTO activities (id, sport, level, season, schedule, price, location, program, birth_years, school_years, start_date, note, created_at, updated_at) VALUES
-- Futsal
('e0000001-0000-0000-0000-000000000001', 'Futsal', 'Petizes', '2026/2027', '[{"weekday":"MONDAY","startTime":"17:15","endTime":"18:00"},{"weekday":"THURSDAY","startTime":"17:15","endTime":"18:00"}]', 27.00, 'Pavilhão', 'Regular', '{2020,2021,2022,2023}', '{AMARELOS,AZUIS,VERMELHOS,ANO_1}', '2026-09-14', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000002', 'Futsal', 'Traquinas', '2026/2027', '[{"weekday":"TUESDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"FRIDAY","startTime":"17:15","endTime":"18:15"}]', 27.00, 'Pavilhão', 'Regular', '{2018,2019}', '{ANO_2,ANO_3}', '2026-09-01', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000003', 'Futsal', 'Benjamins', '2026/2027', '[{"weekday":"MONDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"TUESDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"FRIDAY","startTime":"18:15","endTime":"19:15"}]', 28.00, 'Pavilhão', 'Regular', '{2016,2017}', '{ANO_4,ANO_5}', '2026-08-31', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000004', 'Futsal', 'Infantis', '2026/2027', '[{"weekday":"MONDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"MONDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"WEDNESDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"WEDNESDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"WEDNESDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"THURSDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"THURSDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"FRIDAY","startTime":"19:15","endTime":"20:15"}]', 28.00, 'Pavilhão', 'Regular', '{2014,2015}', '{ANO_6,ANO_7}', '2026-08-31', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000007', 'Futsal', 'Iniciados', '2026/2027', '[{"weekday":"MONDAY","startTime":"20:15","endTime":"21:15"},{"weekday":"TUESDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"THURSDAY","startTime":"20:15","endTime":"21:15"}]', 28.00, 'Pavilhão', 'Regular', '{2012,2013}', '{ANO_8,ANO_9}', '2026-08-31', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000008', 'Futsal', 'Juvenis', '2026/2027', '[{"weekday":"TUESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"THURSDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"FRIDAY","startTime":"20:15","endTime":"21:30"}]', 28.00, 'Pavilhão', 'Regular', '{2010,2011}', '{ANO_10,ANO_11}', '2026-09-01', NULL, NOW(), NOW()),
('e0000001-0000-0000-0000-000000000009', 'Futsal', 'Juniores', '2026/2027', '[{"weekday":"TUESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"WEDNESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"FRIDAY","startTime":"20:15","endTime":"21:30"}]', 28.00, 'Pavilhão', 'Regular', '{2008,2009}', '{ANO_12}', '2026-09-01', NULL, NOW(), NOW()),
-- Voleibol
('e0000002-0000-0000-0000-000000000001', 'Voleibol', 'Minis A', '2026/2027', '[{"weekday":"MONDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"THURSDAY","startTime":"17:15","endTime":"18:15"}]', 27.00, 'Pavilhão', 'Regular', '{2016,2017,2018}', '{ANO_3,ANO_4,ANO_5}', '2026-08-31', NULL, NOW(), NOW()),
('e0000002-0000-0000-0000-000000000002', 'Voleibol', 'Minis A', '2026/2027', '[{"weekday":"MONDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"THURSDAY","startTime":"17:15","endTime":"18:15"}]', 27.00, 'Pavilhão', 'Regular', '{2014,2015}', '{ANO_6,ANO_7}', '2026-08-31', NULL, NOW(), NOW()),
('e0000002-0000-0000-0000-000000000003', 'Voleibol', 'Infantis', '2026/2027', '[{"weekday":"TUESDAY","startTime":"17:15","endTime":"19:15"},{"weekday":"THURSDAY","startTime":"18:15","endTime":"20:15"}]', 28.00, 'Pavilhão', 'Regular', '{2013}', '{ANO_8}', '2026-09-01', NULL, NOW(), NOW()),
('e0000002-0000-0000-0000-000000000004', 'Voleibol', 'Iniciadas', '2026/2027', '[{"weekday":"MONDAY","startTime":"19:15","endTime":"21:15"},{"weekday":"WEDNESDAY","startTime":"18:15","endTime":"20:15"},{"weekday":"FRIDAY","startTime":"18:15","endTime":"20:15"}]', 28.00, 'Pavilhão', 'Regular', '{2012}', '{ANO_9}', '2026-08-31', NULL, NOW(), NOW()),
-- Xadrez
('e0000003-0000-0000-0000-000000000001', 'Xadrez', 'Iniciação', '2026/2027', '[{"weekday":"TUESDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"THURSDAY","startTime":"17:15","endTime":"18:15"}]', 27.00, 'Sala ADCCA', 'Regular', '{2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4,ANO_5,ANO_6,ANO_7,ANO_8,ANO_9,ANO_10,ANO_11,ANO_12}', '2026-09-01', NULL, NOW(), NOW()),
('e0000003-0000-0000-0000-000000000002', 'Xadrez', 'Competição', '2026/2027', '[{"weekday":"TUESDAY","startTime":"18:15","endTime":"19:30"},{"weekday":"THURSDAY","startTime":"18:15","endTime":"19:30"}]', 27.00, 'Sala ADCCA', 'Regular', '{2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4,ANO_5,ANO_6,ANO_7,ANO_8,ANO_9,ANO_10,ANO_11,ANO_12}', '2026-09-01', NULL, NOW(), NOW()),
-- Dança Criativa
('e0000004-0000-0000-0000-000000000001', 'Dança Criativa', 'Iniciação (Amarelos e Azuis)', '2026/2027', '[{"weekday":"THURSDAY","startTime":"17:15","endTime":"18:15"}]', 25.00, 'Ginásio Pequeno', 'Regular', '{2022,2023}', '{AMARELOS,AZUIS}', '2026-10-01', NULL, NOW(), NOW()),
('e0000004-0000-0000-0000-000000000002', 'Dança Criativa', 'Iniciação (Vermelhos)', '2026/2027', '[{"weekday":"TUESDAY","startTime":"17:15","endTime":"18:15"}]', 25.00, 'Ginásio Pequeno', 'Regular', '{2021}', '{VERMELHOS}', '2026-09-29', NULL, NOW(), NOW()),
('e0000004-0000-0000-0000-000000000003', 'Dança Criativa', 'Iniciação (1.º CEB)', '2026/2027', '[{"weekday":"FRIDAY","startTime":"17:15","endTime":"18:15"}]', 25.00, 'Ginásio Pequeno', 'Regular', '{2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4}', '2026-10-02', NULL, NOW(), NOW()),
-- Ginástica
('e0000005-0000-0000-0000-000000000001', 'Ginástica', '1.º CEB', '2026/2027', '[{"weekday":"MONDAY","startTime":"17:30","endTime":"18:15"}]', 25.00, 'Ginásio Pequeno', 'Regular', '{2021,2022,2023}', '{AMARELOS,AZUIS,VERMELHOS}', '2026-09-28', NULL, NOW(), NOW()),
('e0000005-0000-0000-0000-000000000002', 'Ginástica', '1.º CEB', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"16:45","endTime":"17:45"}]', 25.00, 'Ginásio Pequeno', 'Regular', '{2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4}', '2026-09-30', NULL, NOW(), NOW()),
-- Adapt. Meio Aquático
('e0000006-0000-0000-0000-000000000001', 'Adaptação ao Meio Aquático', 'Bebés (Verdes e Laranjas)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"16:45","endTime":"17:30"}]', 25.00, 'Piscina das Termas', 'Regular', '{2024,2025,2026}', '{VERDES,LARANJAS}', '2026-09-30', 'Obrigatória a presença de um adulto na piscina com a criança.', NOW(), NOW()),
('e0000006-0000-0000-0000-000000000002', 'Adaptação ao Meio Aquático', 'Iniciação (Amarelos e Azuis)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"17:30","endTime":"18:15"}]', 25.00, 'Piscina das Termas', 'Regular', '{2022,2023}', '{AMARELOS,AZUIS}', '2026-09-30', NULL, NOW(), NOW()),
('e0000006-0000-0000-0000-000000000003', 'Adaptação ao Meio Aquático', 'Avançado (Vermelhos)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"18:15","endTime":"19:00"}]', 25.00, 'Piscina das Termas', 'Regular', '{2021}', '{VERMELHOS}', '2026-09-30', NULL, NOW(), NOW()),
-- Projeto Hoopi
('e0000007-0000-0000-0000-000000000001', 'Patinagem', 'Vou Patinar!', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"15:15","endTime":"16:45"}]', 25.00, 'Pavilhão', 'Hoopi', '{2015,2016,2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4,ANO_5,ANO_6}', '2026-09-30', NULL, NOW(), NOW()),
('e0000008-0000-0000-0000-000000000001', 'Ténis', 'Vou Jogar! (5.º e 6.º ano)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"14:15","endTime":"15:00"}]', 25.00, 'Pavilhão', 'Hoopi', '{2015,2016}', '{ANO_5,ANO_6}', '2026-09-30', NULL, NOW(), NOW()),
('e0000008-0000-0000-0000-000000000002', 'Ténis', 'Vou Jogar! (3.º e 4.º ano)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"15:15","endTime":"15:45"}]', 25.00, 'Pavilhão', 'Hoopi', '{2017,2018}', '{ANO_3,ANO_4}', '2026-09-30', NULL, NOW(), NOW()),
('e0000008-0000-0000-0000-000000000003', 'Ténis', 'Vou Jogar! (1.º e 2.º ano)', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"16:00","endTime":"16:45"}]', 25.00, 'Pavilhão', 'Hoopi', '{2019,2020}', '{ANO_1,ANO_2}', '2026-09-30', NULL, NOW(), NOW()),
('e0000009-0000-0000-0000-000000000001', 'Xadrez', 'Vou Jogar! Xadrez', '2026/2027', '[{"weekday":"WEDNESDAY","startTime":"15:15","endTime":"16:45"}]', 25.00, 'Sala Xadrez', 'Hoopi', '{2015,2016,2017,2018,2019,2020}', '{ANO_1,ANO_2,ANO_3,ANO_4,ANO_5,ANO_6}', '2026-09-30', NULL, NOW(), NOW());

-- Futsal and Voleibol athletes buy the kit of their sport (the V1 kits carry the sport's name).
UPDATE activities SET kit_name = sport WHERE sport IN ('Futsal', 'Voleibol');


-- =============================================
-- COACHES
-- =============================================
INSERT INTO coaches (id, name, full_name, birth_date, sports, phone, email, nif, cc, monthly_payment, cognito_sub, created_at, updated_at) VALUES
('c0000000-0000-0000-0000-000000000001', 'Ricardo Ferreira', 'Ricardo Ferreira', '1985-03-12', '["Futsal"]', '912345678', 'ricardo.ferreira@email.pt', '234567890', '12345678ZX1', 550.00, 'coach-sub-ricardo-test', NOW(), NOW()),
('c0000000-0000-0000-0000-000000000002', 'Bruno Almeida', 'Bruno Almeida', '1990-07-25', '["Futsal"]', '913456789', 'bruno.almeida@email.pt', '345678901', '23456789ZX2', 500.00, NULL, NOW(), NOW()),
('c0000000-0000-0000-0000-000000000003', 'Carla Mendes', 'Carla Mendes', '1988-11-03', '["Voleibol"]', '914567890', 'carla.mendes@email.pt', '456789012', '34567890ZX3', 450.00, NULL, NOW(), NOW()),
('c0000000-0000-0000-0000-000000000004', 'Pedro Henriques', 'Pedro Henriques', '1975-06-18', '["Xadrez"]', '915678901', 'pedro.henriques@email.pt', '567890123', NULL, 300.00, NULL, NOW(), NOW()),
('c0000000-0000-0000-0000-000000000005', 'Sofia Martins', 'Sofia Martins', '1992-01-30', '["Dança Criativa","Ginástica","Adaptação ao Meio Aquático"]', '916789012', 'sofia.martins@email.pt', '678901234', '56789012ZX5', 600.00, NULL, NOW(), NOW());

-- Assign coaches to activities
UPDATE activities SET coach_id = 'c0000000-0000-0000-0000-000000000001' WHERE id IN (
    'e0000001-0000-0000-0000-000000000001', -- Futsal Petizes
    'e0000001-0000-0000-0000-000000000002', -- Futsal Traquinas
    'e0000001-0000-0000-0000-000000000003', -- Futsal Benjamins
    'e0000001-0000-0000-0000-000000000004'  -- Futsal Infantis
);
UPDATE activities SET coach_id = 'c0000000-0000-0000-0000-000000000002' WHERE id IN (
    'e0000001-0000-0000-0000-000000000007', -- Futsal Iniciados
    'e0000001-0000-0000-0000-000000000008', -- Futsal Juvenis
    'e0000001-0000-0000-0000-000000000009'  -- Futsal Juniores
);
UPDATE activities SET coach_id = 'c0000000-0000-0000-0000-000000000003' WHERE id IN (
    'e0000002-0000-0000-0000-000000000001', -- Voleibol Minis A (younger)
    'e0000002-0000-0000-0000-000000000002', -- Voleibol Minis A (older)
    'e0000002-0000-0000-0000-000000000003', -- Voleibol Infantis
    'e0000002-0000-0000-0000-000000000004'  -- Voleibol Iniciadas
);
UPDATE activities SET coach_id = 'c0000000-0000-0000-0000-000000000004' WHERE id IN (
    'e0000003-0000-0000-0000-000000000001', -- Xadrez Iniciação
    'e0000003-0000-0000-0000-000000000002', -- Xadrez Competição
    'e0000009-0000-0000-0000-000000000001'  -- Xadrez Hoopi
);
UPDATE activities SET coach_id = 'c0000000-0000-0000-0000-000000000005' WHERE id IN (
    'e0000004-0000-0000-0000-000000000001', -- Dança Criativa (Amarelos e Azuis)
    'e0000004-0000-0000-0000-000000000002', -- Dança Criativa (Vermelhos)
    'e0000004-0000-0000-0000-000000000003', -- Dança Criativa (1.º CEB)
    'e0000005-0000-0000-0000-000000000001', -- Ginástica (pré-escolar)
    'e0000005-0000-0000-0000-000000000002', -- Ginástica (1.º CEB)
    'e0000006-0000-0000-0000-000000000001', -- Adapt. Meio Aquático Bebés
    'e0000006-0000-0000-0000-000000000002', -- Adapt. Meio Aquático Iniciação
    'e0000006-0000-0000-0000-000000000003'  -- Adapt. Meio Aquático Avançado
);


-- =============================================
-- PARENTS (Encarregados de Educação)
-- 22 parents representing ~16 families
-- =============================================
INSERT INTO parents (id, name, email, phone, nif, cc, relation, whatsapp_consent, cc_validity, created_at, updated_at) VALUES
-- Family 1: Silva (2 children - siblings in Futsal)
('a0000000-0000-0000-0000-000000000001', 'João Silva', 'joao.silva@email.pt', '912000001', '201234567', '10000001ZZ1', 'PAI', TRUE, '2028-05-15', NOW(), NOW()),
-- Family 2: Santos (3 children - multi-sport family)
('a0000000-0000-0000-0000-000000000002', 'Ana Santos', 'ana.santos@email.pt', '913000002', '202345678', '10000002ZZ2', 'MAE', TRUE, '2029-01-20', NOW(), NOW()),
-- Family 3: Oliveira (2 children - one in Futsal, one in Dança)
('a0000000-0000-0000-0000-000000000003', 'Carlos Oliveira', 'carlos.oliveira@email.pt', '914000003', '203456789', '10000003ZZ3', 'PAI', FALSE, '2027-11-10', NOW(), NOW()),
('a0000000-0000-0000-0000-000000000004', 'Maria Oliveira', 'maria.oliveira@email.pt', '914000004', '204567890', '10000004ZZ4', 'MAE', TRUE, '2027-11-10', NOW(), NOW()),
-- Family 4: Costa (1 child - Voleibol)
('a0000000-0000-0000-0000-000000000005', 'Teresa Costa', 'teresa.costa@email.pt', '915000005', '205678901', '10000005ZZ5', 'MAE', TRUE, '2028-03-22', NOW(), NOW()),
-- Family 5: Pereira (2 children - siblings, one Futsal one Xadrez)
('a0000000-0000-0000-0000-000000000006', 'Manuel Pereira', 'manuel.pereira@email.pt', '916000006', '206789012', '10000006ZZ6', 'PAI', FALSE, NULL, NOW(), NOW()),
-- Family 6: Ferreira (coach Ricardo's child - coach_child discount)
('a0000000-0000-0000-0000-000000000007', 'Patrícia Ferreira', 'patricia.ferreira@email.pt', '917000007', '207890123', '10000007ZZ7', 'MAE', TRUE, '2029-06-01', NOW(), NOW()),
-- Family 7: Rodrigues (1 child - Ginástica + Natação)
('a0000000-0000-0000-0000-000000000008', 'Luísa Rodrigues', 'luisa.rodrigues@email.pt', '918000008', '208901234', NULL, 'MAE', TRUE, NULL, NOW(), NOW()),
-- Family 8: Martins (1 child - Futsal Juvenis)
('a0000000-0000-0000-0000-000000000009', 'António Martins', 'antonio.martins@email.pt', '919000009', '209012345', '10000009ZZ9', 'PAI', FALSE, '2027-08-30', NOW(), NOW()),
-- Family 9: Alves (2 children - multi-activity)
('a0000000-0000-0000-0000-000000000010', 'Sandra Alves', 'sandra.alves@email.pt', '920000010', '210123456', '10000010ZZ0', 'MAE', TRUE, '2028-12-15', NOW(), NOW()),
-- Family 10: Lopes (1 child - Futsal Petizes)
('a0000000-0000-0000-0000-000000000011', 'Rui Lopes', 'rui.lopes@email.pt', '921000011', '211234567', NULL, 'PAI', FALSE, NULL, NOW(), NOW()),
-- Family 11: Sousa (1 child - Voleibol + Xadrez)
('a0000000-0000-0000-0000-000000000012', 'Fernanda Sousa', 'fernanda.sousa@email.pt', '922000012', '212345678', '10000012ZZ2', 'MAE', TRUE, '2028-09-10', NOW(), NOW()),
-- Family 12: Gomes (2 children - one with fee suspension for injury)
('a0000000-0000-0000-0000-000000000013', 'Paulo Gomes', 'paulo.gomes@email.pt', '923000013', '213456789', '10000013ZZ3', 'PAI', TRUE, '2029-02-28', NOW(), NOW()),
-- Family 13: Ribeiro (TUTOR - 1 child in Patinagem Hoopi)
('a0000000-0000-0000-0000-000000000014', 'Helena Ribeiro', 'helena.ribeiro@email.pt', '924000014', '214567890', '10000014ZZ4', 'TUTOR', FALSE, '2027-04-05', NOW(), NOW()),
-- Family 14: Fernandes (1 child - Futsal Juniores)
('a0000000-0000-0000-0000-000000000015', 'Miguel Fernandes', 'miguel.fernandes@email.pt', '925000015', '215678901', '10000015ZZ5', 'PAI', TRUE, '2028-07-20', NOW(), NOW()),
-- Family 15: Carvalho (2 children - Dança + Ginástica)
('a0000000-0000-0000-0000-000000000016', 'Beatriz Carvalho', 'beatriz.carvalho@email.pt', '926000016', '216789012', '10000016ZZ6', 'MAE', TRUE, '2029-03-12', NOW(), NOW()),
-- Family 16: Teixeira (1 child - Ténis Hoopi)
('a0000000-0000-0000-0000-000000000017', 'Nuno Teixeira', 'nuno.teixeira@email.pt', '927000017', '217890123', NULL, 'PAI', FALSE, NULL, NOW(), NOW()),
-- Family 17: Moreira (1 child - Adapt. Meio Aquático Bebés)
('a0000000-0000-0000-0000-000000000018', 'Catarina Moreira', 'catarina.moreira@email.pt', '928000018', '218901234', '10000018ZZ8', 'MAE', TRUE, '2028-10-01', NOW(), NOW()),
-- Family 18: Vieira (1 child - Futsal Iniciados, with fee override)
('a0000000-0000-0000-0000-000000000019', 'Jorge Vieira', 'jorge.vieira@email.pt', '929000019', '219012345', '10000019ZZ9', 'PAI', TRUE, '2027-12-31', NOW(), NOW()),
-- Family 19: Correia (2 children - large family, many activities)
('a0000000-0000-0000-0000-000000000020', 'Isabel Correia', 'isabel.correia@email.pt', '930000020', '220123456', '10000020ZZ0', 'MAE', TRUE, '2029-05-15', NOW(), NOW()),
-- Family 20: Pinto (1 child - Xadrez Competição)
('a0000000-0000-0000-0000-000000000021', 'Vítor Pinto', 'vitor.pinto@email.pt', '931000021', '221234567', '10000021ZZ1', 'PAI', FALSE, '2028-02-14', NOW(), NOW()),
-- Family 21: Monteiro (1 child - cancelled enrollment)
('a0000000-0000-0000-0000-000000000022', 'Sónia Monteiro', 'sonia.monteiro@email.pt', '932000022', '222345678', '10000022ZZ2', 'MAE', TRUE, '2028-08-20', NOW(), NOW());



-- =============================================
-- ATHLETES (42 athletes across all age groups)
-- Birth years matched to activity eligibility
-- =============================================
INSERT INTO athletes (id, name, birth_date, gender, school_year, nif, cc, cc_validity, address, zip_code, city, phone, height, weight, is_caldinhas_student, parent_id, fee_override_amount, fee_override_note, created_at, updated_at) VALUES
-- Family 1: Silva (parent a001) - 2 siblings in Futsal
('d0000000-0000-0000-0000-000000000001', 'Tomás Silva', '2016-02-14', 'M', 'ANO_5', '301234567', '20000001ZZ1', '2030-02-14', 'Rua das Flores 12', '3050-100', 'Cantanhede', NULL, 142, 35, TRUE, 'a0000000-0000-0000-0000-000000000001', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000002', 'Matilde Silva', '2018-08-22', 'F', 'ANO_3', '301234568', '20000002ZZ2', '2030-08-22', 'Rua das Flores 12', '3050-100', 'Cantanhede', NULL, 128, 27, TRUE, 'a0000000-0000-0000-0000-000000000001', NULL, NULL, NOW(), NOW()),
-- Family 2: Santos (parent a002) - 3 children, multi-sport
('d0000000-0000-0000-0000-000000000003', 'Guilherme Santos', '2014-05-03', 'M', 'ANO_7', '302345678', '20000003ZZ3', '2030-05-03', 'Av. da República 45', '3060-200', 'Cantanhede', NULL, 158, 45, TRUE, 'a0000000-0000-0000-0000-000000000002', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000004', 'Leonor Santos', '2016-11-18', 'F', 'ANO_5', '302345679', '20000004ZZ4', '2030-11-18', 'Av. da República 45', '3060-200', 'Cantanhede', NULL, 140, 33, TRUE, 'a0000000-0000-0000-0000-000000000002', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000005', 'Rodrigo Santos', '2019-03-27', 'M', 'ANO_2', '302345680', NULL, NULL, 'Av. da República 45', '3060-200', 'Cantanhede', NULL, 118, 22, TRUE, 'a0000000-0000-0000-0000-000000000002', NULL, NULL, NOW(), NOW()),
-- Family 3: Oliveira (parent a003/a004) - 2 children
('d0000000-0000-0000-0000-000000000006', 'Duarte Oliveira', '2017-09-10', 'M', 'ANO_4', '303456789', '20000006ZZ6', '2031-09-10', 'Largo do Município 8', '3050-150', 'Cantanhede', NULL, 132, 30, FALSE, 'a0000000-0000-0000-0000-000000000003', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000007', 'Beatriz Oliveira', '2020-01-05', 'F', 'ANO_1', '303456790', NULL, NULL, 'Largo do Município 8', '3050-150', 'Cantanhede', NULL, 112, 19, FALSE, 'a0000000-0000-0000-0000-000000000003', NULL, NULL, NOW(), NOW()),
-- Family 4: Costa (parent a005) - 1 child Voleibol
('d0000000-0000-0000-0000-000000000008', 'Inês Costa', '2013-04-12', 'F', 'ANO_8', '304567890', '20000008ZZ8', '2029-04-12', 'Rua do Comércio 22', '3060-100', 'Cantanhede', '965000008', 162, 48, TRUE, 'a0000000-0000-0000-0000-000000000005', NULL, NULL, NOW(), NOW()),
-- Family 5: Pereira (parent a006) - 2 siblings, Futsal + Xadrez
('d0000000-0000-0000-0000-000000000009', 'Afonso Pereira', '2015-07-20', 'M', 'ANO_6', '305678901', '20000009ZZ9', '2031-07-20', 'Rua Nova 3', '3050-200', 'Cantanhede', NULL, 148, 38, TRUE, 'a0000000-0000-0000-0000-000000000006', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000010', 'Carolina Pereira', '2017-12-01', 'F', 'ANO_4', '305678902', NULL, NULL, 'Rua Nova 3', '3050-200', 'Cantanhede', NULL, 130, 28, TRUE, 'a0000000-0000-0000-0000-000000000006', NULL, NULL, NOW(), NOW()),
-- Family 6: Ferreira - coach's child (parent a007)
('d0000000-0000-0000-0000-000000000011', 'Martim Ferreira', '2018-06-15', 'M', 'ANO_3', '306789012', '20000011ZZ1', '2030-06-15', 'Rua dos Pinheiros 7', '3050-250', 'Cantanhede', NULL, 126, 26, TRUE, 'a0000000-0000-0000-0000-000000000007', NULL, NULL, NOW(), NOW()),
-- Family 7: Rodrigues (parent a008) - Ginástica + Natação
('d0000000-0000-0000-0000-000000000012', 'Eva Rodrigues', '2022-03-08', 'F', 'AZUIS', NULL, NULL, NULL, 'Travessa da Igreja 15', '3060-050', 'Cantanhede', NULL, 95, 14, TRUE, 'a0000000-0000-0000-0000-000000000008', NULL, NULL, NOW(), NOW()),
-- Family 8: Martins (parent a009) - Futsal Juvenis
('d0000000-0000-0000-0000-000000000013', 'Diogo Martins', '2010-10-30', 'M', 'ANO_11', '307890123', '20000013ZZ3', '2028-10-30', 'Rua do Lago 40', '3050-300', 'Cantanhede', '966000013', 172, 60, FALSE, 'a0000000-0000-0000-0000-000000000009', NULL, NULL, NOW(), NOW()),
-- Family 9: Alves (parent a010) - 2 children multi-activity
('d0000000-0000-0000-0000-000000000014', 'Francisco Alves', '2015-01-25', 'M', 'ANO_6', '308901234', '20000014ZZ4', '2031-01-25', 'Rua da Liberdade 55', '3060-120', 'Cantanhede', NULL, 150, 40, TRUE, 'a0000000-0000-0000-0000-000000000010', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000015', 'Maria Alves', '2019-09-14', 'F', 'ANO_2', '308901235', NULL, NULL, 'Rua da Liberdade 55', '3060-120', 'Cantanhede', NULL, 116, 21, TRUE, 'a0000000-0000-0000-0000-000000000010', NULL, NULL, NOW(), NOW()),
-- Family 10: Lopes (parent a011) - Futsal Petizes
('d0000000-0000-0000-0000-000000000016', 'Santiago Lopes', '2021-04-02', 'M', 'VERMELHOS', NULL, NULL, NULL, 'Rua do Sol 18', '3050-350', 'Cantanhede', NULL, 108, 17, TRUE, 'a0000000-0000-0000-0000-000000000011', NULL, NULL, NOW(), NOW()),
-- Family 11: Sousa (parent a012) - Voleibol + Xadrez
('d0000000-0000-0000-0000-000000000017', 'Clara Sousa', '2014-08-07', 'F', 'ANO_7', '309012345', '20000017ZZ7', '2030-08-07', 'Rua Central 30', '3060-080', 'Cantanhede', NULL, 155, 42, TRUE, 'a0000000-0000-0000-0000-000000000012', NULL, NULL, NOW(), NOW()),
-- Family 12: Gomes (parent a013) - 2 children, one with injury
('d0000000-0000-0000-0000-000000000018', 'Miguel Gomes', '2013-02-19', 'M', 'ANO_8', '310123456', '20000018ZZ8', '2029-02-19', 'Rua do Parque 5', '3050-400', 'Cantanhede', '967000018', 165, 50, TRUE, 'a0000000-0000-0000-0000-000000000013', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000019', 'Laura Gomes', '2016-06-28', 'F', 'ANO_5', '310123457', NULL, NULL, 'Rua do Parque 5', '3050-400', 'Cantanhede', NULL, 138, 32, TRUE, 'a0000000-0000-0000-0000-000000000013', NULL, NULL, NOW(), NOW()),
-- Family 13: Ribeiro (parent a014 - TUTOR) - Patinagem Hoopi
('d0000000-0000-0000-0000-000000000020', 'André Ribeiro', '2017-11-11', 'M', 'ANO_4', '311234567', '20000020ZZ0', '2031-11-11', 'Rua da Escola 9', '3060-150', 'Cantanhede', NULL, 134, 31, FALSE, 'a0000000-0000-0000-0000-000000000014', NULL, NULL, NOW(), NOW()),
-- Family 14: Fernandes (parent a015) - Futsal Juniores
('d0000000-0000-0000-0000-000000000021', 'Tiago Fernandes', '2008-12-05', 'M', 'ANO_12', '312345678', '20000021ZZ1', '2028-12-05', 'Rua dos Combatentes 20', '3050-450', 'Cantanhede', '968000021', 178, 68, FALSE, 'a0000000-0000-0000-0000-000000000015', NULL, NULL, NOW(), NOW()),
-- Family 15: Carvalho (parent a016) - 2 children, Dança + Ginástica
('d0000000-0000-0000-0000-000000000022', 'Mariana Carvalho', '2020-05-20', 'F', 'ANO_1', NULL, NULL, NULL, 'Rua da Praia 14', '3060-250', 'Cantanhede', NULL, 110, 18, TRUE, 'a0000000-0000-0000-0000-000000000016', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000023', 'Sofia Carvalho', '2022-09-03', 'F', 'AZUIS', NULL, NULL, NULL, 'Rua da Praia 14', '3060-250', 'Cantanhede', NULL, 92, 13, TRUE, 'a0000000-0000-0000-0000-000000000016', NULL, NULL, NOW(), NOW()),
-- Family 16: Teixeira (parent a017) - Ténis Hoopi
('d0000000-0000-0000-0000-000000000024', 'Henrique Teixeira', '2018-02-28', 'M', 'ANO_3', '313456789', NULL, NULL, 'Rua do Moinho 6', '3050-500', 'Cantanhede', NULL, 125, 25, TRUE, 'a0000000-0000-0000-0000-000000000017', NULL, NULL, NOW(), NOW()),
-- Family 17: Moreira (parent a018) - Adapt. Meio Aquático Bebés
('d0000000-0000-0000-0000-000000000025', 'Matias Moreira', '2025-01-15', 'M', 'VERDES', NULL, NULL, NULL, 'Rua da Fonte 33', '3060-300', 'Cantanhede', NULL, 72, 9, FALSE, 'a0000000-0000-0000-0000-000000000018', NULL, NULL, NOW(), NOW()),
-- Family 18: Vieira (parent a019) - Futsal Iniciados, fee override
('d0000000-0000-0000-0000-000000000026', 'Lucas Vieira', '2012-07-08', 'M', 'ANO_9', '314567890', '20000026ZZ6', '2030-07-08', 'Rua do Campo 11', '3050-550', 'Cantanhede', '969000026', 168, 55, TRUE, 'a0000000-0000-0000-0000-000000000019', 20.00, 'Dificuldade financeira - redução aprovada pela direção', NOW(), NOW()),
-- Family 19: Correia (parent a020) - 2 children, many activities
('d0000000-0000-0000-0000-000000000027', 'Rafael Correia', '2012-03-16', 'M', 'ANO_9', '315678901', '20000027ZZ7', '2030-03-16', 'Rua da Esperança 25', '3060-350', 'Cantanhede', NULL, 166, 52, TRUE, 'a0000000-0000-0000-0000-000000000020', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000028', 'Alice Correia', '2015-10-22', 'F', 'ANO_6', '315678902', '20000028ZZ8', '2031-10-22', 'Rua da Esperança 25', '3060-350', 'Cantanhede', NULL, 146, 36, TRUE, 'a0000000-0000-0000-0000-000000000020', NULL, NULL, NOW(), NOW()),
-- Family 20: Pinto (parent a021) - Xadrez Competição
('d0000000-0000-0000-0000-000000000029', 'Gabriel Pinto', '2013-09-25', 'M', 'ANO_8', '316789012', '20000029ZZ9', '2029-09-25', 'Rua do Progresso 42', '3050-600', 'Cantanhede', NULL, 160, 46, FALSE, 'a0000000-0000-0000-0000-000000000021', NULL, NULL, NOW(), NOW()),
-- Family 21: Monteiro (parent a022) - cancelled enrollment
('d0000000-0000-0000-0000-000000000030', 'Lara Monteiro', '2017-04-14', 'F', 'ANO_4', '317890123', NULL, NULL, 'Rua da Paz 7', '3060-400', 'Cantanhede', NULL, 131, 29, TRUE, 'a0000000-0000-0000-0000-000000000022', NULL, NULL, NOW(), NOW()),
-- Additional athletes to fill out teams and cover more age groups
-- Extra Futsal Petizes (born 2020-2023)
('d0000000-0000-0000-0000-000000000031', 'Lourenço Baptista', '2020-07-19', 'M', 'ANO_1', NULL, NULL, NULL, 'Rua Alta 2', '3050-050', 'Cantanhede', NULL, 114, 20, TRUE, 'a0000000-0000-0000-0000-000000000011', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000032', 'Constança Neves', '2021-11-30', 'F', 'VERMELHOS', NULL, NULL, NULL, 'Rua Baixa 14', '3050-060', 'Cantanhede', NULL, 106, 16, TRUE, 'a0000000-0000-0000-0000-000000000008', NULL, NULL, NOW(), NOW()),
-- Extra Futsal Traquinas (born 2018-2019)
('d0000000-0000-0000-0000-000000000033', 'Salvador Nunes', '2019-05-08', 'M', 'ANO_2', '318901234', NULL, NULL, 'Rua do Mercado 20', '3060-060', 'Cantanhede', NULL, 120, 23, TRUE, 'a0000000-0000-0000-0000-000000000010', NULL, NULL, NOW(), NOW()),
-- Extra Futsal Infantis (born 2014-2015)
('d0000000-0000-0000-0000-000000000034', 'Bernardo Loureiro', '2014-12-03', 'M', 'ANO_7', '319012345', '20000034ZZ4', '2030-12-03', 'Rua do Estádio 8', '3050-650', 'Cantanhede', NULL, 156, 44, FALSE, 'a0000000-0000-0000-0000-000000000013', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000035', 'David Machado', '2015-03-21', 'M', 'ANO_6', '320123456', '20000035ZZ5', '2031-03-21', 'Rua dos Lírios 16', '3060-180', 'Cantanhede', NULL, 152, 41, TRUE, 'a0000000-0000-0000-0000-000000000019', NULL, NULL, NOW(), NOW()),
-- Extra Voleibol (born 2012-2017)
('d0000000-0000-0000-0000-000000000036', 'Madalena Figueiredo', '2016-08-14', 'F', 'ANO_5', '321234567', NULL, NULL, 'Rua Verde 22', '3050-700', 'Cantanhede', NULL, 143, 34, TRUE, 'a0000000-0000-0000-0000-000000000012', NULL, NULL, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000037', 'Pilar Fonseca', '2012-06-09', 'F', 'ANO_9', '322345678', '20000037ZZ7', '2030-06-09', 'Rua do Vento 4', '3060-450', 'Cantanhede', '970000037', 164, 49, FALSE, 'a0000000-0000-0000-0000-000000000005', NULL, NULL, NOW(), NOW()),
-- Extra Dança / Ginástica / Aquática (born 2020-2023)
('d0000000-0000-0000-0000-000000000038', 'Aurora Magalhães', '2023-02-10', 'F', 'AMARELOS', NULL, NULL, NULL, 'Rua do Jardim 11', '3050-750', 'Cantanhede', NULL, 88, 12, TRUE, 'a0000000-0000-0000-0000-000000000016', NULL, NULL, NOW(), NOW()),
-- Extra Futsal Iniciados (born 2012-2013)
('d0000000-0000-0000-0000-000000000039', 'Dinis Azevedo', '2013-01-28', 'M', 'ANO_8', '323456789', '20000039ZZ9', '2029-01-28', 'Rua do Norte 35', '3060-500', 'Cantanhede', '971000039', 163, 47, TRUE, 'a0000000-0000-0000-0000-000000000009', NULL, NULL, NOW(), NOW()),
-- Extra Futsal Juvenis (born 2010-2011)
('d0000000-0000-0000-0000-000000000040', 'Vasco Amaral', '2011-04-17', 'M', 'ANO_10', '324567890', '20000040ZZ0', '2029-04-17', 'Rua Direita 50', '3050-080', 'Cantanhede', '972000040', 175, 62, FALSE, 'a0000000-0000-0000-0000-000000000015', NULL, NULL, NOW(), NOW()),
-- Extra Futsal Juniores (born 2008-2009)
('d0000000-0000-0000-0000-000000000041', 'Gonçalo Marques', '2009-08-05', 'M', 'ANO_12', '325678901', '20000041ZZ1', '2029-08-05', 'Rua da Ponte 13', '3060-550', 'Cantanhede', '973000041', 180, 70, FALSE, 'a0000000-0000-0000-0000-000000000009', NULL, NULL, NOW(), NOW()),
-- Extra for Hoopi programs
('d0000000-0000-0000-0000-000000000042', 'Simão Cunha', '2016-10-09', 'M', 'ANO_5', '326789012', NULL, NULL, 'Rua do Castelo 28', '3050-850', 'Cantanhede', NULL, 144, 36, TRUE, 'a0000000-0000-0000-0000-000000000014', NULL, NULL, NOW(), NOW());


-- =============================================
-- ATHLETE SIBLINGS (bidirectional pairs)
-- =============================================
INSERT INTO athlete_siblings (athlete_id, sibling_id) VALUES
-- Family 1: Silva - Tomás & Matilde
('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002'),
('d0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001'),
-- Family 2: Santos - Guilherme, Leonor & Rodrigo (3-way)
('d0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000004'),
('d0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000003'),
('d0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000005'),
('d0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000003'),
('d0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000005'),
('d0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000004'),
-- Family 3: Oliveira - Duarte & Beatriz
('d0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000007'),
('d0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000006'),
-- Family 5: Pereira - Afonso & Carolina
('d0000000-0000-0000-0000-000000000009', 'd0000000-0000-0000-0000-000000000010'),
('d0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000009'),
-- Family 9: Alves - Francisco & Maria
('d0000000-0000-0000-0000-000000000014', 'd0000000-0000-0000-0000-000000000015'),
('d0000000-0000-0000-0000-000000000015', 'd0000000-0000-0000-0000-000000000014'),
-- Family 12: Gomes - Miguel & Laura
('d0000000-0000-0000-0000-000000000018', 'd0000000-0000-0000-0000-000000000019'),
('d0000000-0000-0000-0000-000000000019', 'd0000000-0000-0000-0000-000000000018'),
-- Family 15: Carvalho - Mariana & Sofia
('d0000000-0000-0000-0000-000000000022', 'd0000000-0000-0000-0000-000000000023'),
('d0000000-0000-0000-0000-000000000023', 'd0000000-0000-0000-0000-000000000022'),
-- Family 19: Correia - Rafael & Alice
('d0000000-0000-0000-0000-000000000027', 'd0000000-0000-0000-0000-000000000028'),
('d0000000-0000-0000-0000-000000000028', 'd0000000-0000-0000-0000-000000000027');


-- =============================================
-- ENROLLMENT SUBMISSIONS
-- One submission per athlete per season
-- =============================================
INSERT INTO enrollment_submissions (id, athlete_id, parent_id, season, consent_cancel, consent_data, consent_image, observations, created_at, updated_at) VALUES
-- Family 1: Silva (siblings)
('f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-20 10:00:00+00', '2026-08-20 10:00:00+00'),
('f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-20 10:05:00+00', '2026-08-20 10:05:00+00'),
-- Family 2: Santos (3 kids)
('f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-18 14:00:00+00', '2026-08-18 14:00:00+00'),
('f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-18 14:05:00+00', '2026-08-18 14:05:00+00'),
('f0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-18 14:10:00+00', '2026-08-18 14:10:00+00'),
-- Family 3: Oliveira (siblings)
('f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', '2026/2027', TRUE, TRUE, FALSE, NULL, '2026-08-22 09:00:00+00', '2026-08-22 09:00:00+00'),
('f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', '2026/2027', TRUE, TRUE, FALSE, NULL, '2026-08-22 09:05:00+00', '2026-08-22 09:05:00+00'),
-- Family 4: Costa
('f0000000-0000-0000-0000-000000000008', 'd0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-15 16:00:00+00', '2026-08-15 16:00:00+00'),
-- Family 5: Pereira (siblings)
('f0000000-0000-0000-0000-000000000009', 'd0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-19 11:00:00+00', '2026-08-19 11:00:00+00'),
('f0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000006', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-19 11:05:00+00', '2026-08-19 11:05:00+00'),
-- Family 6: Ferreira (coach's child)
('f0000000-0000-0000-0000-000000000011', 'd0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000007', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-25 08:00:00+00', '2026-08-25 08:00:00+00'),
-- Family 7: Rodrigues
('f0000000-0000-0000-0000-000000000012', 'd0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000008', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-28 15:00:00+00', '2026-08-28 15:00:00+00'),
-- Family 8: Martins
('f0000000-0000-0000-0000-000000000013', 'd0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000009', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-21 10:30:00+00', '2026-08-21 10:30:00+00'),
-- Family 9: Alves (siblings)
('f0000000-0000-0000-0000-000000000014', 'd0000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000010', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-17 13:00:00+00', '2026-08-17 13:00:00+00'),
('f0000000-0000-0000-0000-000000000015', 'd0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000010', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-17 13:05:00+00', '2026-08-17 13:05:00+00'),
-- Family 10: Lopes
('f0000000-0000-0000-0000-000000000016', 'd0000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000011', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-30 09:00:00+00', '2026-08-30 09:00:00+00'),
-- Family 11: Sousa
('f0000000-0000-0000-0000-000000000017', 'd0000000-0000-0000-0000-000000000017', 'a0000000-0000-0000-0000-000000000012', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-16 17:00:00+00', '2026-08-16 17:00:00+00'),
-- Family 12: Gomes (siblings)
('f0000000-0000-0000-0000-000000000018', 'd0000000-0000-0000-0000-000000000018', 'a0000000-0000-0000-0000-000000000013', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-20 14:00:00+00', '2026-08-20 14:00:00+00'),
('f0000000-0000-0000-0000-000000000019', 'd0000000-0000-0000-0000-000000000019', 'a0000000-0000-0000-0000-000000000013', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-20 14:05:00+00', '2026-08-20 14:05:00+00'),
-- Family 13: Ribeiro
('f0000000-0000-0000-0000-000000000020', 'd0000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000014', '2026/2027', TRUE, TRUE, FALSE, NULL, '2026-09-01 10:00:00+00', '2026-09-01 10:00:00+00'),
-- Family 14: Fernandes
('f0000000-0000-0000-0000-000000000021', 'd0000000-0000-0000-0000-000000000021', 'a0000000-0000-0000-0000-000000000015', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-23 11:00:00+00', '2026-08-23 11:00:00+00'),
-- Family 15: Carvalho (siblings)
('f0000000-0000-0000-0000-000000000022', 'd0000000-0000-0000-0000-000000000022', 'a0000000-0000-0000-0000-000000000016', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-05 09:00:00+00', '2026-09-05 09:00:00+00'),
('f0000000-0000-0000-0000-000000000023', 'd0000000-0000-0000-0000-000000000023', 'a0000000-0000-0000-0000-000000000016', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-05 09:05:00+00', '2026-09-05 09:05:00+00'),
-- Family 16: Teixeira
('f0000000-0000-0000-0000-000000000024', 'd0000000-0000-0000-0000-000000000024', 'a0000000-0000-0000-0000-000000000017', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-02 14:00:00+00', '2026-09-02 14:00:00+00'),
-- Family 17: Moreira
('f0000000-0000-0000-0000-000000000025', 'd0000000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-000000000018', '2026/2027', TRUE, TRUE, TRUE, 'Bebé com 1 ano e meio, primeira experiência na água.', '2026-09-10 16:00:00+00', '2026-09-10 16:00:00+00'),
-- Family 18: Vieira
('f0000000-0000-0000-0000-000000000026', 'd0000000-0000-0000-0000-000000000026', 'a0000000-0000-0000-0000-000000000019', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-19 08:30:00+00', '2026-08-19 08:30:00+00'),
-- Family 19: Correia (siblings)
('f0000000-0000-0000-0000-000000000027', 'd0000000-0000-0000-0000-000000000027', 'a0000000-0000-0000-0000-000000000020', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-16 09:00:00+00', '2026-08-16 09:00:00+00'),
('f0000000-0000-0000-0000-000000000028', 'd0000000-0000-0000-0000-000000000028', 'a0000000-0000-0000-0000-000000000020', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-16 09:05:00+00', '2026-08-16 09:05:00+00'),
-- Family 20: Pinto
('f0000000-0000-0000-0000-000000000029', 'd0000000-0000-0000-0000-000000000029', 'a0000000-0000-0000-0000-000000000021', '2026/2027', TRUE, TRUE, FALSE, NULL, '2026-08-24 10:00:00+00', '2026-08-24 10:00:00+00'),
-- Family 21: Monteiro (will have cancelled enrollment)
('f0000000-0000-0000-0000-000000000030', 'd0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000022', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-26 11:00:00+00', '2026-08-26 11:00:00+00'),
-- Extra athletes submissions
('f0000000-0000-0000-0000-000000000031', 'd0000000-0000-0000-0000-000000000031', 'a0000000-0000-0000-0000-000000000011', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-01 08:00:00+00', '2026-09-01 08:00:00+00'),
('f0000000-0000-0000-0000-000000000032', 'd0000000-0000-0000-0000-000000000032', 'a0000000-0000-0000-0000-000000000008', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-03 10:00:00+00', '2026-09-03 10:00:00+00'),
('f0000000-0000-0000-0000-000000000033', 'd0000000-0000-0000-0000-000000000033', 'a0000000-0000-0000-0000-000000000010', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-17 13:10:00+00', '2026-08-17 13:10:00+00'),
('f0000000-0000-0000-0000-000000000034', 'd0000000-0000-0000-0000-000000000034', 'a0000000-0000-0000-0000-000000000013', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-20 14:10:00+00', '2026-08-20 14:10:00+00'),
('f0000000-0000-0000-0000-000000000035', 'd0000000-0000-0000-0000-000000000035', 'a0000000-0000-0000-0000-000000000019', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-19 08:35:00+00', '2026-08-19 08:35:00+00'),
('f0000000-0000-0000-0000-000000000036', 'd0000000-0000-0000-0000-000000000036', 'a0000000-0000-0000-0000-000000000012', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-16 17:05:00+00', '2026-08-16 17:05:00+00'),
('f0000000-0000-0000-0000-000000000037', 'd0000000-0000-0000-0000-000000000037', 'a0000000-0000-0000-0000-000000000005', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-15 16:05:00+00', '2026-08-15 16:05:00+00'),
('f0000000-0000-0000-0000-000000000038', 'd0000000-0000-0000-0000-000000000038', 'a0000000-0000-0000-0000-000000000016', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-09-05 09:10:00+00', '2026-09-05 09:10:00+00'),
('f0000000-0000-0000-0000-000000000039', 'd0000000-0000-0000-0000-000000000039', 'a0000000-0000-0000-0000-000000000009', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-21 10:35:00+00', '2026-08-21 10:35:00+00'),
('f0000000-0000-0000-0000-000000000040', 'd0000000-0000-0000-0000-000000000040', 'a0000000-0000-0000-0000-000000000015', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-23 11:05:00+00', '2026-08-23 11:05:00+00'),
('f0000000-0000-0000-0000-000000000041', 'd0000000-0000-0000-0000-000000000041', 'a0000000-0000-0000-0000-000000000009', '2026/2027', TRUE, TRUE, TRUE, NULL, '2026-08-21 10:40:00+00', '2026-08-21 10:40:00+00'),
('f0000000-0000-0000-0000-000000000042', 'd0000000-0000-0000-0000-000000000042', 'a0000000-0000-0000-0000-000000000014', '2026/2027', TRUE, TRUE, FALSE, NULL, '2026-09-01 10:05:00+00', '2026-09-01 10:05:00+00');


-- =============================================
-- ENROLLMENTS (one per activity per athlete)
-- Maps athletes to activities based on birth year eligibility
-- =============================================
INSERT INTO enrollments (id, submission_id, athlete_id, activity_id, status, fee_override_amount, fee_override_note, effective_start_date, created_at, updated_at) VALUES
-- d001 Tomás Silva (2016) → Futsal Benjamins
('f1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000001-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-20 10:00:00+00', '2026-08-20 10:00:00+00'),
-- d002 Matilde Silva (2018) → Futsal Traquinas
('f1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', 'e0000001-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-20 10:05:00+00', '2026-08-20 10:05:00+00'),
-- d003 Guilherme Santos (2014) → Futsal Infantis + Xadrez Iniciação
('f1000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', 'e0000001-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-18 14:00:00+00', '2026-08-18 14:00:00+00'),
('f1000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', 'e0000003-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-18 14:00:00+00', '2026-08-18 14:00:00+00'),
-- d004 Leonor Santos (2016) → Voleibol Minis A (younger) + Dança Criativa 1.º CEB
('f1000000-0000-0000-0000-000000000005', 'f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', 'e0000002-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-18 14:05:00+00', '2026-08-18 14:05:00+00'),
('f1000000-0000-0000-0000-000000000006', 'f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', 'e0000004-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-10-02', '2026-08-18 14:05:00+00', '2026-08-18 14:05:00+00'),
-- d005 Rodrigo Santos (2019) → Futsal Traquinas
('f1000000-0000-0000-0000-000000000007', 'f0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000005', 'e0000001-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-18 14:10:00+00', '2026-08-18 14:10:00+00'),
-- d006 Duarte Oliveira (2017) → Futsal Benjamins + Ginástica 1.º CEB
('f1000000-0000-0000-0000-000000000008', 'f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000006', 'e0000001-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-22 09:00:00+00', '2026-08-22 09:00:00+00'),
('f1000000-0000-0000-0000-000000000009', 'f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000006', 'e0000005-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-08-22 09:00:00+00', '2026-08-22 09:00:00+00'),
-- d007 Beatriz Oliveira (2020) → Futsal Petizes + Dança Criativa 1.º CEB
('f1000000-0000-0000-0000-000000000010', 'f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000007', 'e0000001-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-14', '2026-08-22 09:05:00+00', '2026-08-22 09:05:00+00'),
('f1000000-0000-0000-0000-000000000011', 'f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000007', 'e0000004-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-10-02', '2026-08-22 09:05:00+00', '2026-08-22 09:05:00+00'),
-- d008 Inês Costa (2013) → Voleibol Infantis
('f1000000-0000-0000-0000-000000000012', 'f0000000-0000-0000-0000-000000000008', 'd0000000-0000-0000-0000-000000000008', 'e0000002-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-15 16:00:00+00', '2026-08-15 16:00:00+00'),
-- d009 Afonso Pereira (2015) → Futsal Infantis
('f1000000-0000-0000-0000-000000000013', 'f0000000-0000-0000-0000-000000000009', 'd0000000-0000-0000-0000-000000000009', 'e0000001-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-19 11:00:00+00', '2026-08-19 11:00:00+00'),
-- d010 Carolina Pereira (2017) → Xadrez Iniciação
('f1000000-0000-0000-0000-000000000014', 'f0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000010', 'e0000003-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-19 11:05:00+00', '2026-08-19 11:05:00+00'),
-- d011 Martim Ferreira (2018) → Futsal Traquinas (coach's child)
('f1000000-0000-0000-0000-000000000015', 'f0000000-0000-0000-0000-000000000011', 'd0000000-0000-0000-0000-000000000011', 'e0000001-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-25 08:00:00+00', '2026-08-25 08:00:00+00'),
-- d012 Eva Rodrigues (2022) → Ginástica pré-escolar + Adapt. Meio Aquático Iniciação
('f1000000-0000-0000-0000-000000000016', 'f0000000-0000-0000-0000-000000000012', 'd0000000-0000-0000-0000-000000000012', 'e0000005-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-28', '2026-08-28 15:00:00+00', '2026-08-28 15:00:00+00'),
('f1000000-0000-0000-0000-000000000017', 'f0000000-0000-0000-0000-000000000012', 'd0000000-0000-0000-0000-000000000012', 'e0000006-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-08-28 15:00:00+00', '2026-08-28 15:00:00+00'),
-- d013 Diogo Martins (2010) → Futsal Juvenis
('f1000000-0000-0000-0000-000000000018', 'f0000000-0000-0000-0000-000000000013', 'd0000000-0000-0000-0000-000000000013', 'e0000001-0000-0000-0000-000000000008', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-21 10:30:00+00', '2026-08-21 10:30:00+00'),
-- d014 Francisco Alves (2015) → Futsal Infantis + Xadrez Iniciação
('f1000000-0000-0000-0000-000000000019', 'f0000000-0000-0000-0000-000000000014', 'd0000000-0000-0000-0000-000000000014', 'e0000001-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-17 13:00:00+00', '2026-08-17 13:00:00+00'),
('f1000000-0000-0000-0000-000000000020', 'f0000000-0000-0000-0000-000000000014', 'd0000000-0000-0000-0000-000000000014', 'e0000003-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-17 13:00:00+00', '2026-08-17 13:00:00+00'),
-- d015 Maria Alves (2019) → Futsal Traquinas
('f1000000-0000-0000-0000-000000000021', 'f0000000-0000-0000-0000-000000000015', 'd0000000-0000-0000-0000-000000000015', 'e0000001-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-17 13:05:00+00', '2026-08-17 13:05:00+00'),
-- d016 Santiago Lopes (2021) → Futsal Petizes
('f1000000-0000-0000-0000-000000000022', 'f0000000-0000-0000-0000-000000000016', 'd0000000-0000-0000-0000-000000000016', 'e0000001-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-14', '2026-08-30 09:00:00+00', '2026-08-30 09:00:00+00'),
-- d017 Clara Sousa (2014) → Voleibol Minis A (older) + Xadrez Competição
('f1000000-0000-0000-0000-000000000023', 'f0000000-0000-0000-0000-000000000017', 'd0000000-0000-0000-0000-000000000017', 'e0000002-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-16 17:00:00+00', '2026-08-16 17:00:00+00'),
('f1000000-0000-0000-0000-000000000024', 'f0000000-0000-0000-0000-000000000017', 'd0000000-0000-0000-0000-000000000017', 'e0000003-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-16 17:00:00+00', '2026-08-16 17:00:00+00'),
-- d018 Miguel Gomes (2013) → Futsal Iniciados (will have fee suspension)
('f1000000-0000-0000-0000-000000000025', 'f0000000-0000-0000-0000-000000000018', 'd0000000-0000-0000-0000-000000000018', 'e0000001-0000-0000-0000-000000000007', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-20 14:00:00+00', '2026-08-20 14:00:00+00'),
-- d019 Laura Gomes (2016) → Voleibol Minis A (younger)
('f1000000-0000-0000-0000-000000000026', 'f0000000-0000-0000-0000-000000000019', 'd0000000-0000-0000-0000-000000000019', 'e0000002-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-20 14:05:00+00', '2026-08-20 14:05:00+00'),
-- d020 André Ribeiro (2017) → Patinagem Hoopi
('f1000000-0000-0000-0000-000000000027', 'f0000000-0000-0000-0000-000000000020', 'd0000000-0000-0000-0000-000000000020', 'e0000007-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-01 10:00:00+00', '2026-09-01 10:00:00+00'),
-- d021 Tiago Fernandes (2008) → Futsal Juniores
('f1000000-0000-0000-0000-000000000028', 'f0000000-0000-0000-0000-000000000021', 'd0000000-0000-0000-0000-000000000021', 'e0000001-0000-0000-0000-000000000009', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-23 11:00:00+00', '2026-08-23 11:00:00+00'),
-- d022 Mariana Carvalho (2020) → Dança Criativa 1.º CEB + Ginástica 1.º CEB
('f1000000-0000-0000-0000-000000000029', 'f0000000-0000-0000-0000-000000000022', 'd0000000-0000-0000-0000-000000000022', 'e0000004-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-10-02', '2026-09-05 09:00:00+00', '2026-09-05 09:00:00+00'),
('f1000000-0000-0000-0000-000000000030', 'f0000000-0000-0000-0000-000000000022', 'd0000000-0000-0000-0000-000000000022', 'e0000005-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-05 09:00:00+00', '2026-09-05 09:00:00+00'),
-- d023 Sofia Carvalho (2022) → Dança Criativa (Amarelos e Azuis)
('f1000000-0000-0000-0000-000000000031', 'f0000000-0000-0000-0000-000000000023', 'd0000000-0000-0000-0000-000000000023', 'e0000004-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-10-01', '2026-09-05 09:05:00+00', '2026-09-05 09:05:00+00'),
-- d024 Henrique Teixeira (2018) → Ténis Hoopi (3.º e 4.º ano)
('f1000000-0000-0000-0000-000000000032', 'f0000000-0000-0000-0000-000000000024', 'd0000000-0000-0000-0000-000000000024', 'e0000008-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-02 14:00:00+00', '2026-09-02 14:00:00+00'),
-- d025 Matias Moreira (2025) → Adapt. Meio Aquático Bebés
('f1000000-0000-0000-0000-000000000033', 'f0000000-0000-0000-0000-000000000025', 'd0000000-0000-0000-0000-000000000025', 'e0000006-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-10 16:00:00+00', '2026-09-10 16:00:00+00'),
-- d026 Lucas Vieira (2012) → Futsal Iniciados (fee override on athlete level)
('f1000000-0000-0000-0000-000000000034', 'f0000000-0000-0000-0000-000000000026', 'd0000000-0000-0000-0000-000000000026', 'e0000001-0000-0000-0000-000000000007', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-19 08:30:00+00', '2026-08-19 08:30:00+00'),
-- d027 Rafael Correia (2012) → Futsal Iniciados + Xadrez Competição
('f1000000-0000-0000-0000-000000000035', 'f0000000-0000-0000-0000-000000000027', 'd0000000-0000-0000-0000-000000000027', 'e0000001-0000-0000-0000-000000000007', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-16 09:00:00+00', '2026-08-16 09:00:00+00'),
('f1000000-0000-0000-0000-000000000036', 'f0000000-0000-0000-0000-000000000027', 'd0000000-0000-0000-0000-000000000027', 'e0000003-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-16 09:00:00+00', '2026-08-16 09:00:00+00'),
-- d028 Alice Correia (2015) → Voleibol Minis A (older) + Patinagem Hoopi
('f1000000-0000-0000-0000-000000000037', 'f0000000-0000-0000-0000-000000000028', 'd0000000-0000-0000-0000-000000000028', 'e0000002-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-16 09:05:00+00', '2026-08-16 09:05:00+00'),
('f1000000-0000-0000-0000-000000000038', 'f0000000-0000-0000-0000-000000000028', 'd0000000-0000-0000-0000-000000000028', 'e0000007-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-08-16 09:05:00+00', '2026-08-16 09:05:00+00'),
-- d029 Gabriel Pinto (2013) → Xadrez Competição
('f1000000-0000-0000-0000-000000000039', 'f0000000-0000-0000-0000-000000000029', 'd0000000-0000-0000-0000-000000000029', 'e0000003-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-24 10:00:00+00', '2026-08-24 10:00:00+00'),
-- d030 Lara Monteiro (2017) → Futsal Benjamins (CANCELLED)
('f1000000-0000-0000-0000-000000000040', 'f0000000-0000-0000-0000-000000000030', 'd0000000-0000-0000-0000-000000000030', 'e0000001-0000-0000-0000-000000000003', 'CANCELLED', NULL, NULL, '2026-08-31', '2026-08-26 11:00:00+00', '2026-09-15 10:00:00+00'),
-- d031 Lourenço Baptista (2020) → Futsal Petizes
('f1000000-0000-0000-0000-000000000041', 'f0000000-0000-0000-0000-000000000031', 'd0000000-0000-0000-0000-000000000031', 'e0000001-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-14', '2026-09-01 08:00:00+00', '2026-09-01 08:00:00+00'),
-- d032 Constança Neves (2021) → Futsal Petizes + Adapt. Meio Aquático Avançado
('f1000000-0000-0000-0000-000000000042', 'f0000000-0000-0000-0000-000000000032', 'd0000000-0000-0000-0000-000000000032', 'e0000001-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-14', '2026-09-03 10:00:00+00', '2026-09-03 10:00:00+00'),
('f1000000-0000-0000-0000-000000000043', 'f0000000-0000-0000-0000-000000000032', 'd0000000-0000-0000-0000-000000000032', 'e0000006-0000-0000-0000-000000000003', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-03 10:00:00+00', '2026-09-03 10:00:00+00'),
-- d033 Salvador Nunes (2019) → Futsal Traquinas
('f1000000-0000-0000-0000-000000000044', 'f0000000-0000-0000-0000-000000000033', 'd0000000-0000-0000-0000-000000000033', 'e0000001-0000-0000-0000-000000000002', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-17 13:10:00+00', '2026-08-17 13:10:00+00'),
-- d034 Bernardo Loureiro (2014) → Futsal Infantis
('f1000000-0000-0000-0000-000000000045', 'f0000000-0000-0000-0000-000000000034', 'd0000000-0000-0000-0000-000000000034', 'e0000001-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-20 14:10:00+00', '2026-08-20 14:10:00+00'),
-- d035 David Machado (2015) → Futsal Infantis
('f1000000-0000-0000-0000-000000000046', 'f0000000-0000-0000-0000-000000000035', 'd0000000-0000-0000-0000-000000000035', 'e0000001-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-19 08:35:00+00', '2026-08-19 08:35:00+00'),
-- d036 Madalena Figueiredo (2016) → Voleibol Minis A (younger)
('f1000000-0000-0000-0000-000000000047', 'f0000000-0000-0000-0000-000000000036', 'd0000000-0000-0000-0000-000000000036', 'e0000002-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-16 17:05:00+00', '2026-08-16 17:05:00+00'),
-- d037 Pilar Fonseca (2012) → Voleibol Iniciadas
('f1000000-0000-0000-0000-000000000048', 'f0000000-0000-0000-0000-000000000037', 'd0000000-0000-0000-0000-000000000037', 'e0000002-0000-0000-0000-000000000004', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-15 16:05:00+00', '2026-08-15 16:05:00+00'),
-- d038 Aurora Magalhães (2023) → Dança Criativa (Amarelos e Azuis)
('f1000000-0000-0000-0000-000000000049', 'f0000000-0000-0000-0000-000000000038', 'd0000000-0000-0000-0000-000000000038', 'e0000004-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-10-01', '2026-09-05 09:10:00+00', '2026-09-05 09:10:00+00'),
-- d039 Dinis Azevedo (2013) → Futsal Iniciados
('f1000000-0000-0000-0000-000000000050', 'f0000000-0000-0000-0000-000000000039', 'd0000000-0000-0000-0000-000000000039', 'e0000001-0000-0000-0000-000000000007', 'ACTIVE', NULL, NULL, '2026-08-31', '2026-08-21 10:35:00+00', '2026-08-21 10:35:00+00'),
-- d040 Vasco Amaral (2011) → Futsal Juvenis
('f1000000-0000-0000-0000-000000000051', 'f0000000-0000-0000-0000-000000000040', 'd0000000-0000-0000-0000-000000000040', 'e0000001-0000-0000-0000-000000000008', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-23 11:05:00+00', '2026-08-23 11:05:00+00'),
-- d041 Gonçalo Marques (2009) → Futsal Juniores
('f1000000-0000-0000-0000-000000000052', 'f0000000-0000-0000-0000-000000000041', 'd0000000-0000-0000-0000-000000000041', 'e0000001-0000-0000-0000-000000000009', 'ACTIVE', NULL, NULL, '2026-09-01', '2026-08-21 10:40:00+00', '2026-08-21 10:40:00+00'),
-- d042 Simão Cunha (2016) → Patinagem Hoopi + Xadrez Hoopi
('f1000000-0000-0000-0000-000000000053', 'f0000000-0000-0000-0000-000000000042', 'd0000000-0000-0000-0000-000000000042', 'e0000007-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-01 10:05:00+00', '2026-09-01 10:05:00+00'),
('f1000000-0000-0000-0000-000000000054', 'f0000000-0000-0000-0000-000000000042', 'd0000000-0000-0000-0000-000000000042', 'e0000009-0000-0000-0000-000000000001', 'ACTIVE', NULL, NULL, '2026-09-30', '2026-09-01 10:05:00+00', '2026-09-01 10:05:00+00');


-- =============================================
-- TEAMS (subdivisions of activities)
-- =============================================
INSERT INTO teams (id, name, schedule, activity_id, created_at, updated_at) VALUES
-- Futsal Infantis (activity e0000001-...-004) - 2 teams splitting the schedule
('a1000000-0000-0000-0000-000000000001', 'Infantis A', '[{"weekday":"MONDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"WEDNESDAY","startTime":"17:15","endTime":"18:15"},{"weekday":"FRIDAY","startTime":"19:15","endTime":"20:15"}]', 'e0000001-0000-0000-0000-000000000004', NOW(), NOW()),
('a1000000-0000-0000-0000-000000000002', 'Infantis B', '[{"weekday":"MONDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"WEDNESDAY","startTime":"18:15","endTime":"19:15"},{"weekday":"THURSDAY","startTime":"18:15","endTime":"19:15"}]', 'e0000001-0000-0000-0000-000000000004', NOW(), NOW()),
-- Futsal Iniciados (activity e0000001-...-007) - 1 team
('a1000000-0000-0000-0000-000000000003', 'Iniciados', '[{"weekday":"MONDAY","startTime":"20:15","endTime":"21:15"},{"weekday":"TUESDAY","startTime":"19:15","endTime":"20:15"},{"weekday":"THURSDAY","startTime":"20:15","endTime":"21:15"}]', 'e0000001-0000-0000-0000-000000000007', NOW(), NOW()),
-- Futsal Juvenis (activity e0000001-...-008) - 1 team
('a1000000-0000-0000-0000-000000000004', 'Juvenis', '[{"weekday":"TUESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"THURSDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"FRIDAY","startTime":"20:15","endTime":"21:30"}]', 'e0000001-0000-0000-0000-000000000008', NOW(), NOW()),
-- Futsal Juniores (activity e0000001-...-009) - 1 team
('a1000000-0000-0000-0000-000000000005', 'Juniores', '[{"weekday":"TUESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"WEDNESDAY","startTime":"20:15","endTime":"21:30"},{"weekday":"FRIDAY","startTime":"20:15","endTime":"21:30"}]', 'e0000001-0000-0000-0000-000000000009', NOW(), NOW()),
-- Voleibol Minis A younger (activity e0000002-...-001) - 1 team
('a1000000-0000-0000-0000-000000000006', 'Minis', NULL, 'e0000002-0000-0000-0000-000000000001', NOW(), NOW()),
-- Voleibol Iniciadas (activity e0000002-...-004) - 1 team
('a1000000-0000-0000-0000-000000000007', 'Iniciadas', NULL, 'e0000002-0000-0000-0000-000000000004', NOW(), NOW());

-- =============================================
-- TEAM ↔ ATHLETE assignments (with jersey numbers for competitive teams)
-- =============================================
INSERT INTO team_athletes (team_id, athlete_id, jersey_number) VALUES
-- Infantis A: Guilherme Santos, Afonso Pereira, Francisco Alves
('a1000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 7),
('a1000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000009', 10),
('a1000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000014', 5),
-- Infantis B: Bernardo Loureiro, David Machado
('a1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000034', 9),
('a1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000035', 11),
-- Iniciados: Miguel Gomes, Lucas Vieira, Rafael Correia, Dinis Azevedo
('a1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000018', 4),
('a1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000026', 8),
('a1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000027', 6),
('a1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000039', 12),
-- Juvenis: Diogo Martins, Vasco Amaral
('a1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000013', 10),
('a1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000040', 7),
-- Juniores: Tiago Fernandes, Gonçalo Marques
('a1000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000021', 9),
('a1000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000041', 11),
-- Voleibol Minis: Leonor Santos, Laura Gomes, Madalena Figueiredo
('a1000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000004', NULL),
('a1000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000019', NULL),
('a1000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000036', NULL),
-- Voleibol Iniciadas: Pilar Fonseca
('a1000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000037', NULL);

-- =============================================
-- TEAM ↔ COACH assignments
-- =============================================
INSERT INTO team_coaches (team_id, coach_id) VALUES
-- Futsal teams → Ricardo Ferreira (Infantis) and Bruno Almeida (Iniciados, Juvenis, Juniores)
('a1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
('a1000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001'),
('a1000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002'),
('a1000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000002'),
('a1000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000002'),
-- Voleibol teams → Carla Mendes
('a1000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000003'),
('a1000000-0000-0000-0000-000000000007', 'c0000000-0000-0000-0000-000000000003');


-- =============================================
-- INVOICES - September 2026 (PAID) and October 2026 (SENT/DRAFT/OVERDUE)
-- Mid-season snapshot: September fully paid, October in progress
-- UNIQUE constraint: (parent_id, reference_month)
-- =============================================

-- SEPTEMBER 2026 INVOICES (all PAID)
INSERT INTO invoices (id, parent_id, reference_month, gross_amount, credit_applied, net_amount, status, pay_link_url, sent_at, paid_at, created_at, updated_at) VALUES
-- a001 João Silva: 2 kids (Benjamins 28€ + Traquinas 27€) - sibling discount 10% on 2nd = 27*0.9=24.30 + Equipment kit 70€
('ae000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-09', 125.00, 0.00, 122.30, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-12 14:30:00+00', '2026-09-08 09:00:00+00', '2026-09-12 14:30:00+00'),
-- a002 Ana Santos: 3 kids (Infantis 28€ + Voleibol 27€ + Dança 25€ + Traquinas 27€) - sibling discount on cheaper + Equipment 45€
('ae000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', '2026-09', 152.00, 0.00, 144.50, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-10 18:00:00+00', '2026-09-08 09:00:00+00', '2026-09-10 18:00:00+00'),
-- a003 Carlos Oliveira: 2 kids (Benjamins 28€ + Ginástica 25€ + Petizes 27€ + Dança 25€) - sibling discount
('ae000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', '2026-09', 105.00, 0.00, 97.50, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-11 10:15:00+00', '2026-09-08 09:00:00+00', '2026-09-11 10:15:00+00'),
-- a005 Teresa Costa: 1 kid (Voleibol Infantis 28€)
('ae000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005', '2026-09', 28.00, 0.00, 28.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-09 20:00:00+00', '2026-09-08 09:00:00+00', '2026-09-09 20:00:00+00'),
-- a006 Manuel Pereira: 2 kids (Infantis 28€ + Xadrez 27€) - sibling discount
('ae000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000006', '2026-09', 55.00, 0.00, 52.30, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-13 16:45:00+00', '2026-09-08 09:00:00+00', '2026-09-13 16:45:00+00'),
-- a007 Patrícia Ferreira: coach's child (Traquinas 27€ - coach_child discount 10%)
('ae000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000007', '2026-09', 27.00, 0.00, 24.30, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-08 12:00:00+00', '2026-09-08 09:00:00+00', '2026-09-08 12:00:00+00'),
-- a008 Luísa Rodrigues: 1 kid (Ginástica 25€ + Adapt. Aquático 25€) - multi-activity discount
('ae000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000008', '2026-09', 50.00, 0.00, 47.50, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-14 09:30:00+00', '2026-09-08 09:00:00+00', '2026-09-14 09:30:00+00'),
-- a009 António Martins: 1 kid (Juvenis 28€)
('ae000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000009', '2026-09', 28.00, 0.00, 28.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-10 11:00:00+00', '2026-09-08 09:00:00+00', '2026-09-10 11:00:00+00'),
-- a010 Sandra Alves: 2 kids (Infantis 28€ + Xadrez 27€ + Traquinas 27€) - sibling + multi-activity
('ae000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000010', '2026-09', 82.00, 0.00, 76.70, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-15 17:00:00+00', '2026-09-08 09:00:00+00', '2026-09-15 17:00:00+00'),
-- a011 Rui Lopes: 1 kid (Petizes 27€)
('ae000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000011', '2026-09', 27.00, 0.00, 27.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-09 08:15:00+00', '2026-09-08 09:00:00+00', '2026-09-09 08:15:00+00'),
-- a012 Fernanda Sousa: 1 kid (Voleibol 27€ + Xadrez 27€) - multi-activity discount
('ae000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000012', '2026-09', 54.00, 0.00, 51.30, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-12 19:00:00+00', '2026-09-08 09:00:00+00', '2026-09-12 19:00:00+00'),
-- a013 Paulo Gomes: 2 kids (Iniciados 28€ + Voleibol 27€) - sibling discount
('ae000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000013', '2026-09', 55.00, 0.00, 52.30, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-11 14:00:00+00', '2026-09-08 09:00:00+00', '2026-09-11 14:00:00+00'),
-- a015 Miguel Fernandes: 1 kid (Juniores 28€)
('ae000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000015', '2026-09', 28.00, 0.00, 28.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-09 22:00:00+00', '2026-09-08 09:00:00+00', '2026-09-09 22:00:00+00'),
-- a016 Beatriz Carvalho: 2 kids (Dança 25€ + Ginástica 25€ + Dança 25€) - sibling + multi-activity
('ae000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000016', '2026-09', 75.00, 0.00, 70.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-14 20:30:00+00', '2026-09-08 09:00:00+00', '2026-09-14 20:30:00+00'),
-- a019 Jorge Vieira: 1 kid (fee override 20€)
('ae000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000019', '2026-09', 20.00, 0.00, 20.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-10 09:00:00+00', '2026-09-08 09:00:00+00', '2026-09-10 09:00:00+00'),
-- a020 Isabel Correia: 2 kids (Iniciados 28€ + Xadrez 27€ + Voleibol 27€ + Patinagem 25€) - sibling + multi
('ae000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000020', '2026-09', 107.00, 0.00, 99.50, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-13 10:00:00+00', '2026-09-08 09:00:00+00', '2026-09-13 10:00:00+00'),
-- a021 Vítor Pinto: 1 kid (Xadrez 27€)
('ae000000-0000-0000-0000-000000000017', 'a0000000-0000-0000-0000-000000000021', '2026-09', 27.00, 0.00, 27.00, 'PAID', NULL, '2026-09-08 09:00:00+00', '2026-09-11 08:45:00+00', '2026-09-08 09:00:00+00', '2026-09-11 08:45:00+00'),

-- OCTOBER 2026 INVOICES (mix of SENT, DRAFT, OVERDUE)
-- a001 João Silva: same as Sept
('ae000000-0000-0000-0000-000000000018', 'a0000000-0000-0000-0000-000000000001', '2026-10', 52.30, 0.00, 52.30, 'SENT', 'https://ifthenpay.com/pay/mock-001-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a002 Ana Santos: same as Sept
('ae000000-0000-0000-0000-000000000019', 'a0000000-0000-0000-0000-000000000002', '2026-10', 99.50, 0.00, 99.50, 'SENT', 'https://ifthenpay.com/pay/mock-002-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a003 Carlos Oliveira: same as Sept
('ae000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000003', '2026-10', 97.50, 0.00, 97.50, 'SENT', 'https://ifthenpay.com/pay/mock-003-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a005 Teresa Costa: PAID already in Oct
('ae000000-0000-0000-0000-000000000021', 'a0000000-0000-0000-0000-000000000005', '2026-10', 28.00, 0.00, 28.00, 'PAID', NULL, '2026-10-08 09:00:00+00', '2026-10-09 11:00:00+00', '2026-10-08 09:00:00+00', '2026-10-09 11:00:00+00'),
-- a006 Manuel Pereira: OVERDUE (hasn't paid)
('ae000000-0000-0000-0000-000000000022', 'a0000000-0000-0000-0000-000000000006', '2026-10', 52.30, 0.00, 52.30, 'OVERDUE', 'https://ifthenpay.com/pay/mock-006-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-15 09:00:00+00'),
-- a009 António Martins: DRAFT (not yet sent)
('ae000000-0000-0000-0000-000000000023', 'a0000000-0000-0000-0000-000000000009', '2026-10', 28.00, 0.00, 28.00, 'DRAFT', NULL, NULL, NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a010 Sandra Alves: SENT
('ae000000-0000-0000-0000-000000000024', 'a0000000-0000-0000-0000-000000000010', '2026-10', 76.70, 0.00, 76.70, 'SENT', 'https://ifthenpay.com/pay/mock-010-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a012 Fernanda Sousa: SENT
('ae000000-0000-0000-0000-000000000025', 'a0000000-0000-0000-0000-000000000012', '2026-10', 51.30, 0.00, 51.30, 'SENT', 'https://ifthenpay.com/pay/mock-012-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a015 Miguel Fernandes: PAID
('ae000000-0000-0000-0000-000000000026', 'a0000000-0000-0000-0000-000000000015', '2026-10', 28.00, 0.00, 28.00, 'PAID', NULL, '2026-10-08 09:00:00+00', '2026-10-10 15:00:00+00', '2026-10-08 09:00:00+00', '2026-10-10 15:00:00+00'),
-- a019 Jorge Vieira: SENT (fee override 20€)
('ae000000-0000-0000-0000-000000000027', 'a0000000-0000-0000-0000-000000000019', '2026-10', 20.00, 0.00, 20.00, 'SENT', 'https://ifthenpay.com/pay/mock-019-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00'),
-- a020 Isabel Correia: SENT with credit applied (from overpayment)
('ae000000-0000-0000-0000-000000000028', 'a0000000-0000-0000-0000-000000000020', '2026-10', 99.50, 15.00, 84.50, 'SENT', 'https://ifthenpay.com/pay/mock-020-oct', '2026-10-08 09:00:00+00', NULL, '2026-10-08 09:00:00+00', '2026-10-08 09:00:00+00');


-- =============================================
-- EQUIPMENT ORDERS (5 orders in various statuses)
-- References equipment_items seeded in V1 migration
-- =============================================
INSERT INTO equipment_orders (id, athlete_id, parent_id, coach_id, recipient_name, items, total_amount, billing_month, status, payment_status, override_amount, override_reason, created_at, updated_at) VALUES
-- Order 1: Tomás Silva - Futsal kit (COMPLETED/PAID, September)
('e1000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', NULL, NULL,
 '[{"itemId":"10000000-0000-0000-0000-000000000001","name":"T-shirt de jogo (azul)","quantity":1,"price":25.00,"size":"8","isKitItem":true,"kitGroup":"Futsal"},{"itemId":"10000000-0000-0000-0000-000000000003","name":"Calções de jogo","quantity":1,"price":15.00,"size":"8","isKitItem":true,"kitGroup":"Futsal"},{"itemId":"10000000-0000-0000-0000-000000000004","name":"Meias azuis","quantity":1,"price":8.00,"size":"8-10 (27-30)","isKitItem":true,"kitGroup":"Futsal"}]',
 70.00, '2026-09', 'COMPLETED', 'PAID', 70.00, 'Kit completo Futsal', '2026-08-25 10:00:00+00', '2026-09-15 10:00:00+00'),
-- Order 2: Guilherme Santos - extras (COMPLETED/PAID, September)
('e1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', NULL, NULL,
 '[{"itemId":"10000000-0000-0000-0000-000000000010","name":"T-shirt treino","quantity":1,"price":15.00,"size":"12","isKitItem":false,"kitGroup":null},{"itemId":"10000000-0000-0000-0000-000000000017","name":"Sweat com capuz","quantity":1,"price":30.00,"size":"12","isKitItem":false,"kitGroup":null}]',
 45.00, '2026-09', 'COMPLETED', 'PAID', NULL, NULL, '2026-08-28 14:00:00+00', '2026-09-20 11:00:00+00'),
-- Order 3: Inês Costa - Voleibol kit (AWAITING delivery/NOT_INVOICED, October)
('e1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', NULL, NULL,
 '[{"itemId":"10000000-0000-0000-0000-000000000006","name":"T-shirt de jogo (azul)","quantity":1,"price":25.00,"size":"14","isKitItem":true,"kitGroup":"Voleibol"},{"itemId":"10000000-0000-0000-0000-000000000008","name":"Calções de voleibol","quantity":1,"price":15.00,"size":"14","isKitItem":true,"kitGroup":"Voleibol"}]',
 55.00, '2026-10', 'AWAITING', 'NOT_INVOICED', 55.00, 'Kit completo Voleibol', '2026-09-30 09:00:00+00', '2026-10-05 09:00:00+00'),
-- Order 4: Diogo Martins - mochila (PENDING/NOT_INVOICED, October)
('e1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000009', NULL, NULL,
 '[{"itemId":"10000000-0000-0000-0000-000000000022","name":"Mochila grande","quantity":1,"price":25.00,"size":null,"isKitItem":false,"kitGroup":null}]',
 25.00, '2026-10', 'PENDING', 'NOT_INVOICED', NULL, NULL, '2026-10-02 16:00:00+00', '2026-10-02 16:00:00+00'),
-- Order 5: Coach Bruno Almeida - bulk order for team (COMPLETED/PAID)
('e1000000-0000-0000-0000-000000000005', NULL, NULL, 'c0000000-0000-0000-0000-000000000002', 'Bruno Almeida',
 '[{"itemId":"10000000-0000-0000-0000-000000000018","name":"Blusão","quantity":2,"price":35.00,"size":"L","isKitItem":false,"kitGroup":null},{"itemId":"10000000-0000-0000-0000-000000000012","name":"T-shirt saída","quantity":2,"price":15.00,"size":"L","isKitItem":false,"kitGroup":null}]',
 100.00, '2026-09', 'COMPLETED', 'PAID', NULL, NULL, '2026-08-20 11:00:00+00', '2026-09-10 14:00:00+00');


-- =============================================
-- INVOICE LINE ITEMS
-- =============================================
INSERT INTO invoice_line_items (id, invoice_id, enrollment_id, equipment_order_id, ferias_desportivas_enrollment_id, colonias_enrollment_id, description, amount, type, created_at) VALUES
-- September invoice i001 (João Silva): Tomás Benjamins + Matilde Traquinas + Equipment
('af000000-0000-0000-0000-000000000001', 'ae000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', NULL, NULL, NULL, 'Futsal - Benjamins (Tomás Silva)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000002', 'ae000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000002', NULL, NULL, NULL, 'Futsal - Traquinas (Matilde Silva)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000053', 'ae000000-0000-0000-0000-000000000001', NULL, 'e1000000-0000-0000-0000-000000000001', NULL, NULL, 'Equipamento (Tomás Silva)', 70.00, 'EQUIPMENT', '2026-09-08 09:00:00+00'),
-- September invoice i002 (Ana Santos): Guilherme Infantis + Xadrez, Leonor Voleibol + Dança, Rodrigo Traquinas + Equipment
('af000000-0000-0000-0000-000000000003', 'ae000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000003', NULL, NULL, NULL, 'Futsal - Infantis (Guilherme Santos)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000004', 'ae000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000004', NULL, NULL, NULL, 'Xadrez - Iniciação (Guilherme Santos)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000005', 'ae000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000005', NULL, NULL, NULL, 'Voleibol - Minis A (Leonor Santos)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000006', 'ae000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000006', NULL, NULL, NULL, 'Dança Criativa - 1.º CEB (Leonor Santos)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000007', 'ae000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000007', NULL, NULL, NULL, 'Futsal - Traquinas (Rodrigo Santos)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000054', 'ae000000-0000-0000-0000-000000000002', NULL, 'e1000000-0000-0000-0000-000000000002', NULL, NULL, 'Equipamento (Guilherme Santos)', 45.00, 'EQUIPMENT', '2026-09-08 09:00:00+00'),
-- September invoice i003 (Carlos Oliveira): Duarte Benjamins + Ginástica, Beatriz Petizes + Dança
('af000000-0000-0000-0000-000000000008', 'ae000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000008', NULL, NULL, NULL, 'Futsal - Benjamins (Duarte Oliveira)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000009', 'ae000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000009', NULL, NULL, NULL, 'Ginástica - 1.º CEB (Duarte Oliveira)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000010', 'ae000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000010', NULL, NULL, NULL, 'Futsal - Petizes (Beatriz Oliveira)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000011', 'ae000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000011', NULL, NULL, NULL, 'Dança Criativa - 1.º CEB (Beatriz Oliveira)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i004 (Teresa Costa): Inês Voleibol Infantis
('af000000-0000-0000-0000-000000000012', 'ae000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000012', NULL, NULL, NULL, 'Voleibol - Infantis (Inês Costa)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i005 (Manuel Pereira): Afonso Infantis + Carolina Xadrez
('af000000-0000-0000-0000-000000000013', 'ae000000-0000-0000-0000-000000000005', 'f1000000-0000-0000-0000-000000000013', NULL, NULL, NULL, 'Futsal - Infantis (Afonso Pereira)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000014', 'ae000000-0000-0000-0000-000000000005', 'f1000000-0000-0000-0000-000000000014', NULL, NULL, NULL, 'Xadrez - Iniciação (Carolina Pereira)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i006 (Patrícia Ferreira): Martim Traquinas with coach discount
('af000000-0000-0000-0000-000000000015', 'ae000000-0000-0000-0000-000000000006', 'f1000000-0000-0000-0000-000000000015', NULL, NULL, NULL, 'Futsal - Traquinas (Martim Ferreira)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i007 (Luísa Rodrigues): Eva Ginástica + Adapt. Aquático
('af000000-0000-0000-0000-000000000016', 'ae000000-0000-0000-0000-000000000007', 'f1000000-0000-0000-0000-000000000016', NULL, NULL, NULL, 'Ginástica - Pré-escolar (Eva Rodrigues)', 25.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000017', 'ae000000-0000-0000-0000-000000000007', 'f1000000-0000-0000-0000-000000000017', NULL, NULL, NULL, 'Adapt. Meio Aquático - Iniciação (Eva Rodrigues)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i008 (António Martins): Diogo Juvenis
('af000000-0000-0000-0000-000000000018', 'ae000000-0000-0000-0000-000000000008', 'f1000000-0000-0000-0000-000000000018', NULL, NULL, NULL, 'Futsal - Juvenis (Diogo Martins)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i009 (Sandra Alves): Francisco Infantis + Xadrez, Maria Traquinas
('af000000-0000-0000-0000-000000000019', 'ae000000-0000-0000-0000-000000000009', 'f1000000-0000-0000-0000-000000000019', NULL, NULL, NULL, 'Futsal - Infantis (Francisco Alves)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000020', 'ae000000-0000-0000-0000-000000000009', 'f1000000-0000-0000-0000-000000000020', NULL, NULL, NULL, 'Xadrez - Iniciação (Francisco Alves)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000021', 'ae000000-0000-0000-0000-000000000009', 'f1000000-0000-0000-0000-000000000021', NULL, NULL, NULL, 'Futsal - Traquinas (Maria Alves)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i010 (Rui Lopes): Santiago Petizes
('af000000-0000-0000-0000-000000000022', 'ae000000-0000-0000-0000-000000000010', 'f1000000-0000-0000-0000-000000000022', NULL, NULL, NULL, 'Futsal - Petizes (Santiago Lopes)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i011 (Fernanda Sousa): Clara Voleibol + Xadrez
('af000000-0000-0000-0000-000000000023', 'ae000000-0000-0000-0000-000000000011', 'f1000000-0000-0000-0000-000000000023', NULL, NULL, NULL, 'Voleibol - Minis A (Clara Sousa)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000024', 'ae000000-0000-0000-0000-000000000011', 'f1000000-0000-0000-0000-000000000024', NULL, NULL, NULL, 'Xadrez - Competição (Clara Sousa)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i012 (Paulo Gomes): Miguel Iniciados + Laura Voleibol
('af000000-0000-0000-0000-000000000025', 'ae000000-0000-0000-0000-000000000012', 'f1000000-0000-0000-0000-000000000025', NULL, NULL, NULL, 'Futsal - Iniciados (Miguel Gomes)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000026', 'ae000000-0000-0000-0000-000000000012', 'f1000000-0000-0000-0000-000000000026', NULL, NULL, NULL, 'Voleibol - Minis A (Laura Gomes)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i013 (Miguel Fernandes): Tiago Juniores
('af000000-0000-0000-0000-000000000027', 'ae000000-0000-0000-0000-000000000013', 'f1000000-0000-0000-0000-000000000028', NULL, NULL, NULL, 'Futsal - Juniores (Tiago Fernandes)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i014 (Beatriz Carvalho): Mariana Dança+Ginástica, Sofia Dança
('af000000-0000-0000-0000-000000000028', 'ae000000-0000-0000-0000-000000000014', 'f1000000-0000-0000-0000-000000000029', NULL, NULL, NULL, 'Dança Criativa - 1.º CEB (Mariana Carvalho)', 25.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000029', 'ae000000-0000-0000-0000-000000000014', 'f1000000-0000-0000-0000-000000000030', NULL, NULL, NULL, 'Ginástica - 1.º CEB (Mariana Carvalho)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000030', 'ae000000-0000-0000-0000-000000000014', 'f1000000-0000-0000-0000-000000000031', NULL, NULL, NULL, 'Dança Criativa - Amarelos e Azuis (Sofia Carvalho)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i015 (Jorge Vieira): Lucas Iniciados (fee override 20€)
('af000000-0000-0000-0000-000000000031', 'ae000000-0000-0000-0000-000000000015', 'f1000000-0000-0000-0000-000000000034', NULL, NULL, NULL, 'Mensalidade Lucas Vieira (valor fixado)', 20.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i016 (Isabel Correia): Rafael Iniciados+Xadrez, Alice Voleibol+Patinagem
('af000000-0000-0000-0000-000000000032', 'ae000000-0000-0000-0000-000000000016', 'f1000000-0000-0000-0000-000000000035', NULL, NULL, NULL, 'Futsal - Iniciados (Rafael Correia)', 28.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000033', 'ae000000-0000-0000-0000-000000000016', 'f1000000-0000-0000-0000-000000000036', NULL, NULL, NULL, 'Xadrez - Competição (Rafael Correia)', 24.30, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000034', 'ae000000-0000-0000-0000-000000000016', 'f1000000-0000-0000-0000-000000000037', NULL, NULL, NULL, 'Voleibol - Minis A (Alice Correia)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000035', 'ae000000-0000-0000-0000-000000000016', 'f1000000-0000-0000-0000-000000000038', NULL, NULL, NULL, 'Patinagem - Hoopi (Alice Correia)', 22.50, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),
-- September invoice i017 (Vítor Pinto): Gabriel Xadrez
('af000000-0000-0000-0000-000000000036', 'ae000000-0000-0000-0000-000000000017', 'f1000000-0000-0000-0000-000000000039', NULL, NULL, NULL, 'Xadrez - Competição (Gabriel Pinto)', 27.00, 'MONTHLY_FEE', '2026-09-08 09:00:00+00'),

-- October line items (sample for a few invoices)
-- Oct i018 (João Silva)
('af000000-0000-0000-0000-000000000037', 'ae000000-0000-0000-0000-000000000018', 'f1000000-0000-0000-0000-000000000001', NULL, NULL, NULL, 'Futsal - Benjamins (Tomás Silva)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000038', 'ae000000-0000-0000-0000-000000000018', 'f1000000-0000-0000-0000-000000000002', NULL, NULL, NULL, 'Futsal - Traquinas (Matilde Silva)', 24.30, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
-- Oct i019 (Ana Santos)
('af000000-0000-0000-0000-000000000039', 'ae000000-0000-0000-0000-000000000019', 'f1000000-0000-0000-0000-000000000003', NULL, NULL, NULL, 'Futsal - Infantis (Guilherme Santos)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000040', 'ae000000-0000-0000-0000-000000000019', 'f1000000-0000-0000-0000-000000000004', NULL, NULL, NULL, 'Xadrez - Iniciação (Guilherme Santos)', 24.30, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000041', 'ae000000-0000-0000-0000-000000000019', 'f1000000-0000-0000-0000-000000000005', NULL, NULL, NULL, 'Voleibol - Minis A (Leonor Santos)', 27.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000042', 'ae000000-0000-0000-0000-000000000019', 'f1000000-0000-0000-0000-000000000006', NULL, NULL, NULL, 'Dança Criativa - 1.º CEB (Leonor Santos)', 22.50, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000043', 'ae000000-0000-0000-0000-000000000019', 'f1000000-0000-0000-0000-000000000007', NULL, NULL, NULL, 'Futsal - Traquinas (Rodrigo Santos)', 24.30, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
-- Oct i021 (Teresa Costa - PAID)
('af000000-0000-0000-0000-000000000044', 'ae000000-0000-0000-0000-000000000021', 'f1000000-0000-0000-0000-000000000012', NULL, NULL, NULL, 'Voleibol - Infantis (Inês Costa)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
-- Oct i022 (Manuel Pereira - OVERDUE)
('af000000-0000-0000-0000-000000000045', 'ae000000-0000-0000-0000-000000000022', 'f1000000-0000-0000-0000-000000000013', NULL, NULL, NULL, 'Futsal - Infantis (Afonso Pereira)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000046', 'ae000000-0000-0000-0000-000000000022', 'f1000000-0000-0000-0000-000000000014', NULL, NULL, NULL, 'Xadrez - Iniciação (Carolina Pereira)', 24.30, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
-- Oct i026 (Miguel Fernandes - PAID)
('af000000-0000-0000-0000-000000000047', 'ae000000-0000-0000-0000-000000000026', 'f1000000-0000-0000-0000-000000000028', NULL, NULL, NULL, 'Futsal - Juniores (Tiago Fernandes)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
-- Oct i028 (Isabel Correia - with credit)
('af000000-0000-0000-0000-000000000048', 'ae000000-0000-0000-0000-000000000028', 'f1000000-0000-0000-0000-000000000035', NULL, NULL, NULL, 'Futsal - Iniciados (Rafael Correia)', 28.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000049', 'ae000000-0000-0000-0000-000000000028', 'f1000000-0000-0000-0000-000000000036', NULL, NULL, NULL, 'Xadrez - Competição (Rafael Correia)', 24.30, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000050', 'ae000000-0000-0000-0000-000000000028', 'f1000000-0000-0000-0000-000000000037', NULL, NULL, NULL, 'Voleibol - Minis A (Alice Correia)', 27.00, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000051', 'ae000000-0000-0000-0000-000000000028', 'f1000000-0000-0000-0000-000000000038', NULL, NULL, NULL, 'Patinagem - Hoopi (Alice Correia)', 22.50, 'MONTHLY_FEE', '2026-10-08 09:00:00+00'),
('af000000-0000-0000-0000-000000000052', 'ae000000-0000-0000-0000-000000000028', NULL, NULL, NULL, NULL, 'Crédito aplicado', -15.00, 'CREDIT', '2026-10-08 09:00:00+00');

-- The sport each fee was charged for, which the revenue by sport adds up.
UPDATE invoice_line_items li SET sport = a.sport
FROM enrollments e
JOIN activities a ON a.id = e.activity_id
WHERE e.id = li.enrollment_id;


-- =============================================
-- FÉRIAS DESPORTIVAS - September 2026 edition (past, closed)
-- =============================================
INSERT INTO ferias_desportivas_editions (id, name, type, start_date, end_date, season, observations, max_capacity, is_open, price_per_day_athlete, price_per_day_non_athlete, price_per_week_athlete, price_per_week_non_athlete, created_at, updated_at) VALUES
('fd000000-0000-0000-0000-000000000001', 'Férias Desportivas - Setembro 2026', 'SEPTEMBER', '2026-09-07', '2026-09-11', '2026/2027', 'Semana de atividades multidesportivas para preparar o início da época.', 30, FALSE, 15.00, 20.00, 50.00, 65.00, '2026-07-15 10:00:00+00', '2026-09-06 10:00:00+00');

-- Daily programs for September edition (Mon 7 Sep - Fri 11 Sep 2026)
INSERT INTO ferias_desportivas_daily_programs (id, edition_id, date, program_name) VALUES
('fd300000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-000000000001', '2026-09-07', 'Jogos tradicionais'),
('fd300000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000001', '2026-09-08', 'Torneio de futsal'),
('fd300000-0000-0000-0000-000000000003', 'fd000000-0000-0000-0000-000000000001', '2026-09-09', 'Cinema + Pipocas'),
('fd300000-0000-0000-0000-000000000004', 'fd000000-0000-0000-0000-000000000001', '2026-09-10', 'Piscina'),
('fd300000-0000-0000-0000-000000000005', 'fd000000-0000-0000-0000-000000000001', '2026-09-11', 'Peddy Paper');

-- Férias Desportivas Enrollments (4 enrollments: 3 ADCCA athletes, 1 non-athlete)
INSERT INTO ferias_desportivas_enrollments (id, edition_id, athlete_id, parent_id, child_name, child_birth_date, is_adcca_athlete, selected_tiers, selected_days, total_amount, billing_month, status, observations, created_at, updated_at) VALUES
-- Tomás Silva - full week (all 5 days → weekly rate)
('fd200000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Tomás Silva', '2016-02-14', TRUE,
 '[{"tierId":"week","label":"Semana completa","quantity":1,"unitPrice":50.00}]',
 '["2026-09-07","2026-09-08","2026-09-09","2026-09-10","2026-09-11"]',
 50.00, '2026-09', 'INVOICED', NULL, '2026-08-10 10:00:00+00', '2026-09-08 09:00:00+00'),
-- Guilherme Santos - full week (all 5 days → weekly rate)
('fd200000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'Guilherme Santos', '2014-05-03', TRUE,
 '[{"tierId":"week","label":"Semana completa","quantity":1,"unitPrice":50.00}]',
 '["2026-09-07","2026-09-08","2026-09-09","2026-09-10","2026-09-11"]',
 50.00, '2026-09', 'INVOICED', NULL, '2026-08-12 14:00:00+00', '2026-09-08 09:00:00+00'),
-- Afonso Pereira - 3 individual days (Mon, Tue, Wed → 3 × daily rate)
('fd200000-0000-0000-0000-000000000003', 'fd000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', 'Afonso Pereira', '2015-07-20', TRUE,
 '[{"tierId":"day","label":"Dia avulso","quantity":3,"unitPrice":15.00}]',
 '["2026-09-07","2026-09-08","2026-09-09"]',
 45.00, '2026-09', 'INVOICED', 'Só pode 2.ª, 3.ª e 4.ª feira.', '2026-08-15 09:00:00+00', '2026-09-08 09:00:00+00'),
-- Non-athlete child (external) - full week (all 5 days → weekly rate non-athlete)
('fd200000-0000-0000-0000-000000000004', 'fd000000-0000-0000-0000-000000000001', NULL, 'a0000000-0000-0000-0000-000000000022', 'Pedro Monteiro', '2015-11-20', FALSE,
 '[{"tierId":"week","label":"Semana completa","quantity":1,"unitPrice":65.00}]',
 '["2026-09-07","2026-09-08","2026-09-09","2026-09-10","2026-09-11"]',
 65.00, '2026-09', 'INVOICED', NULL, '2026-08-18 11:00:00+00', '2026-09-08 09:00:00+00');

-- =============================================
-- CHRISTMAS Férias Desportivas edition (upcoming, open)
-- Next week's Friday to the Tuesday after it, counted from the day the database is seeded: the e2e
-- sign-up books its days, and with fixed dates it failed once they had passed.
-- =============================================
INSERT INTO ferias_desportivas_editions (id, name, type, start_date, end_date, season, observations, max_capacity, is_open, price_per_day_athlete, price_per_day_non_athlete, price_per_week_athlete, price_per_week_non_athlete, created_at, updated_at) VALUES
('fd000000-0000-0000-0000-000000000002', 'Férias Desportivas - Natal 2026', 'CHRISTMAS', date_trunc('week', CURRENT_DATE)::date + 11, date_trunc('week', CURRENT_DATE)::date + 15, '2026/2027', 'Atividades de Natal com torneios e jogos temáticos.', 25, TRUE, 15.00, 20.00, 55.00, 70.00, '2026-10-01 10:00:00+00', '2026-10-01 10:00:00+00');

-- Daily programs for Christmas edition: Friday, Saturday (no program), Monday and Tuesday
INSERT INTO ferias_desportivas_daily_programs (id, edition_id, date, program_name) VALUES
('fd300000-0000-0000-0000-000000000006', 'fd000000-0000-0000-0000-000000000002', date_trunc('week', CURRENT_DATE)::date + 11, 'Torneio de Natal'),
('fd300000-0000-0000-0000-000000000007', 'fd000000-0000-0000-0000-000000000002', date_trunc('week', CURRENT_DATE)::date + 12, NULL),
('fd300000-0000-0000-0000-000000000008', 'fd000000-0000-0000-0000-000000000002', date_trunc('week', CURRENT_DATE)::date + 14, 'Oficina de Natal'),
('fd300000-0000-0000-0000-000000000009', 'fd000000-0000-0000-0000-000000000002', date_trunc('week', CURRENT_DATE)::date + 15, 'Festa de encerramento');


-- =============================================
-- COLÓNIAS - Summer 2026 edition (past, closed)
-- =============================================
INSERT INTO colonias_editions (id, name, start_date, end_date, season, price, max_capacity, observations, is_open, created_at, updated_at) VALUES
('c0100000-0000-0000-0000-000000000001', 'Colónias de Férias - Verão 2026', '2026-07-14', '2026-07-25', '2026/2027', 120.00, 25, 'Duas semanas de atividades na natureza com pernoita. Inclui alimentação e seguro.', FALSE, '2026-05-01 10:00:00+00', '2026-07-26 10:00:00+00');

-- Colónias Enrollments (3 enrollments, all INVOICED)
INSERT INTO colonias_enrollments (id, edition_id, athlete_id, parent_id, child_name, child_birth_date, school_year, amount, billing_month, status, observations, created_at, updated_at) VALUES
-- Guilherme Santos
('c0200000-0000-0000-0000-000000000001', 'c0100000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'Guilherme Santos', '2014-05-03', 'ANO_7', 120.00, '2026-07', 'INVOICED', NULL, '2026-06-01 14:00:00+00', '2026-07-08 09:00:00+00'),
-- Afonso Pereira
('c0200000-0000-0000-0000-000000000002', 'c0100000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', 'Afonso Pereira', '2015-07-20', 'ANO_6', 120.00, '2026-07', 'INVOICED', NULL, '2026-06-05 10:00:00+00', '2026-07-08 09:00:00+00'),
-- Francisco Alves
('c0200000-0000-0000-0000-000000000003', 'c0100000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000010', 'Francisco Alves', '2015-01-25', 'ANO_6', 120.00, '2026-07', 'INVOICED', 'Alergia a amendoins - informar equipa de cozinha.', '2026-06-10 09:00:00+00', '2026-07-08 09:00:00+00');


-- =============================================
-- FEE SUSPENSIONS
-- CHECK constraint: exactly one of parent_id/athlete_id/enrollment_id must be set
-- =============================================
INSERT INTO fee_suspensions (id, parent_id, athlete_id, enrollment_id, start_date, end_date, reason, created_at) VALUES
-- Miguel Gomes (d018) - enrollment-level suspension due to knee injury (Futsal Iniciados)
('f5000000-0000-0000-0000-000000000001', NULL, NULL, 'f1000000-0000-0000-0000-000000000025', '2026-10-07', '2026-11-30', 'Lesão no joelho direito durante treino. Médico recomenda 2 meses de repouso.', '2026-10-07 10:00:00+00'),
-- Lara Monteiro (d030) - athlete-level suspension (medical leave before cancellation)
('f5000000-0000-0000-0000-000000000002', NULL, 'd0000000-0000-0000-0000-000000000030', NULL, '2026-09-01', '2026-09-14', 'Problemas de saúde - aguardar avaliação médica.', '2026-09-01 08:00:00+00');

-- =============================================
-- PARENT CREDITS
-- =============================================
INSERT INTO parent_credits (id, parent_id, amount, remaining, reason, applied_invoice_id, created_at) VALUES
-- Isabel Correia (a020): 15€ credit from overpayment, partially applied to October invoice
('c1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000020', 15.00, 0.00, 'Sobrepagamento na fatura de Julho 2026 (transferência bancária com valor superior).', 'ae000000-0000-0000-0000-000000000028', '2026-08-01 10:00:00+00'),
-- Sónia Monteiro (a022): 28€ credit from cancelled enrollment (September refund), not yet applied
('c1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000022', 28.00, 28.00, 'Reembolso por cancelamento de inscrição na atividade Futsal Benjamins (Lara Monteiro) - mês de Setembro.', NULL, '2026-09-16 10:00:00+00');


-- =============================================
-- NEWS ARTICLES
-- =============================================
INSERT INTO news_articles (id, title, summary, body, image_document_id, external_link, visible, published_at, created_at, updated_at) VALUES
('aa000000-0000-0000-0000-000000000001',
 'Início da Época 2026/2027',
 'A nova época desportiva arranca em Setembro com novidades nas modalidades e horários.',
 '<h2>Bem-vindos à época 2026/2027!</h2><p>A ADCCA tem o prazer de anunciar o início de mais uma época desportiva. Este ano contamos com <strong>9 modalidades</strong> disponíveis para crianças e jovens dos 0 aos 18 anos.</p><h3>Novidades</h3><ul><li>Novos horários de Futsal para Petizes e Traquinas</li><li>Reforço da equipa técnica de Voleibol</li><li>Projeto Hoopi com novas atividades às quartas-feiras</li></ul><p>As inscrições estão abertas através do nosso site. Para mais informações, contacte-nos pelo email geral@adcca.pt.</p>',
 NULL, NULL, TRUE, '2026-08-25',
 '2026-08-25 10:00:00+00', '2026-08-25 10:00:00+00'),

('aa000000-0000-0000-0000-000000000002',
 'Resultados - Torneio de Futsal Sub-12',
 'Os nossos Benjamins conquistaram o 2.º lugar no Torneio Regional de Futsal Sub-12 em Coimbra.',
 '<h2>Excelente prestação dos Benjamins!</h2><p>No passado dia 5 de Outubro, a equipa de Futsal Benjamins da ADCCA participou no <strong>Torneio Regional de Futsal Sub-12</strong> realizado no Pavilhão Municipal de Coimbra.</p><p>Após 4 jogos intensos, a equipa garantiu um merecido <strong>2.º lugar</strong>, perdendo apenas na final por 3-2 contra o CRC Coimbra.</p><h3>Resultados</h3><ul><li>ADCCA 4 - 1 Académica</li><li>ADCCA 3 - 0 Naval</li><li>ADCCA 2 - 2 Condeixa (vitória nos penáltis)</li><li>ADCCA 2 - 3 CRC Coimbra (final)</li></ul><p>Parabéns a todos os atletas e ao mister Ricardo Ferreira!</p>',
 NULL, NULL, TRUE, '2026-10-06',
 '2026-10-06 18:00:00+00', '2026-10-06 18:00:00+00'),

('aa000000-0000-0000-0000-000000000003',
 'Inscrições Abertas - Férias Desportivas de Natal',
 'Já estão abertas as inscrições para as Férias Desportivas de Natal 2026. Vagas limitadas a 25 participantes.',
 '<h2>Férias Desportivas de Natal 2026</h2><p>A ADCCA organiza mais uma edição das Férias Desportivas, desta vez durante a interrupção letiva de Natal.</p><h3>Informações</h3><ul><li><strong>Datas:</strong> 18 a 22 de Dezembro de 2026</li><li><strong>Horário:</strong> 9h00 às 17h00</li><li><strong>Local:</strong> Pavilhão e espaços exteriores da ADCCA</li><li><strong>Preço atletas:</strong> 55€ (semana) / 15€ (dia)</li><li><strong>Preço não-atletas:</strong> 70€ (semana) / 20€ (dia)</li></ul><p>Atividades incluem futsal, voleibol, jogos tradicionais, oficinas de Natal e muito mais!</p><p><strong>Vagas limitadas a 25 participantes.</strong> Inscreva-se já no nosso site.</p>',
 NULL, NULL, TRUE, '2026-10-01',
 '2026-10-01 09:00:00+00', '2026-10-01 09:00:00+00'),

('aa000000-0000-0000-0000-000000000004',
 'Convocatória - Assembleia Geral Ordinária',
 'Convocam-se todos os sócios para a Assembleia Geral Ordinária a realizar no dia 15 de Novembro.',
 '<h2>Assembleia Geral Ordinária</h2><p>Convocam-se todos os sócios da ADCCA para a <strong>Assembleia Geral Ordinária</strong>, que terá lugar no dia <strong>15 de Novembro de 2026</strong>, pelas 21h00, na Sala ADCCA.</p><h3>Ordem de Trabalhos</h3><ol><li>Aprovação da ata da reunião anterior</li><li>Relatório de atividades 2025/2026</li><li>Relatório financeiro 2025/2026</li><li>Plano de atividades 2026/2027</li><li>Orçamento 2026/2027</li><li>Discussão e votação</li></ol><p>A presença de todos é fundamental para o futuro da associação.</p>',
 NULL, NULL, FALSE, '2026-10-20',
 '2026-10-15 14:00:00+00', '2026-10-15 14:00:00+00');


-- =============================================
-- FINANCIAL ENTRIES (manual revenues and costs)
-- References financial_categories seeded in V1:
--   20000000-...-001 = Aluguer de pavilhão (REVENUE)
--   20000000-...-002 = Festas de aniversário (REVENUE)
--   20000000-...-003 = Manutenção (COST)
--   20000000-...-004 = Material (COST)
-- =============================================
INSERT INTO financial_entries (id, category_id, description, amount, date, is_recurring, recurrence_end, parent_entry_id, created_at, updated_at) VALUES
-- Monthly pavilion rental revenue (recurring)
('fe000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Aluguer mensal do pavilhão - Câmara Municipal', 150.00, '2026-09-01', TRUE, '2027-06-30', NULL, '2026-09-01 10:00:00+00', '2026-09-01 10:00:00+00'),
-- September recurrence instance
('fe000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Aluguer mensal do pavilhão - Câmara Municipal', 150.00, '2026-10-01', FALSE, NULL, 'fe000000-0000-0000-0000-000000000001', '2026-10-01 10:00:00+00', '2026-10-01 10:00:00+00'),
-- Birthday party revenue (one-off)
('fe000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Festa de aniversário - família Rodrigues (27 Set)', 75.00, '2026-09-27', FALSE, NULL, NULL, '2026-09-28 09:00:00+00', '2026-09-28 09:00:00+00'),
-- Another birthday party
('fe000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', 'Festa de aniversário - família Costa (11 Out)', 75.00, '2026-10-11', FALSE, NULL, NULL, '2026-10-12 09:00:00+00', '2026-10-12 09:00:00+00'),
-- Maintenance cost (one-off)
('fe000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000003', 'Reparação do sistema de iluminação do pavilhão', 320.00, '2026-09-15', FALSE, NULL, NULL, '2026-09-15 14:00:00+00', '2026-09-15 14:00:00+00'),
-- Material cost (one-off)
('fe000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000004', 'Compra de bolas de futsal (10 unidades) e coletes', 185.00, '2026-08-28', FALSE, NULL, NULL, '2026-08-28 11:00:00+00', '2026-08-28 11:00:00+00'),
-- Another material cost
('fe000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000004', 'Rede de voleibol nova + postes de substituição', 250.00, '2026-09-20', FALSE, NULL, NULL, '2026-09-20 16:00:00+00', '2026-09-20 16:00:00+00');

-- =============================================
-- ATHLETE INJURIES (two open injuries in the Infantis A squad)
-- =============================================
INSERT INTO athlete_injuries (id, athlete_id, started_on, description, expected_return, notes, created_at, updated_at) VALUES
-- Afonso Pereira (#10) - ankle sprain
('b1000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000009', '2026-10-01', 'Entorse no tornozelo direito', '2026-11-20', 'Lesão ocorreu no treino de 15/10', '2026-10-01 10:00:00+00', '2026-10-01 10:00:00+00'),
-- Francisco Alves (#5) - thigh strain
('b1000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000014', '2026-10-01', 'Distensão muscular na coxa esquerda', '2026-10-28', 'Já faz trabalho de ginásio', '2026-10-01 10:00:00+00', '2026-10-01 10:00:00+00');

-- =============================================
-- TEAM COMPETITIONS (sample competition for Infantis A)
-- =============================================
INSERT INTO team_competitions (id, team_id, season, competition_name, phase, kind, position, created_at, updated_at) VALUES
('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', '2026/2027', 'Campeonato Distrital Infantis', '1.ª Série', 'LEAGUE', 3, '2026-09-15 10:00:00+00', '2026-10-20 14:00:00+00');

-- Ricardo is Martim's father; the mother is the guardian, so this link gives her the coach-child discount.
INSERT INTO coach_children (id, coach_id, athlete_id, created_at, updated_at) VALUES
('b3000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000011', NOW(), NOW());

END
$$;

-- =============================================
-- OPPONENT CLUBS AND GAMES (fictional), around the current week so the agenda has something to
-- show. A block of its own, so local databases seeded before the agenda get it too.
-- =============================================
DO $$
DECLARE
    monday date := date_trunc('week', (now() AT TIME ZONE 'Europe/Lisbon'))::date;
BEGIN
IF NOT EXISTS (SELECT 1 FROM seasons WHERE id = 'b0000000-0000-0000-0000-000000000001')
   OR EXISTS (SELECT 1 FROM opponent_clubs WHERE id = 'b4000000-0000-0000-0000-000000000001') THEN
    RETURN;
END IF;

INSERT INTO opponent_clubs (id, name, name_key, pavilion_name, pavilion_maps_url, updated_by_name, created_at, updated_at) VALUES
('b4000000-0000-0000-0000-000000000001', 'GD Fontelo', 'gd fontelo', 'Pavilhão Municipal do Fontelo', NULL, 'Direção', NOW(), NOW()),
('b4000000-0000-0000-0000-000000000002', 'CR Vilar', 'cr vilar', 'Pavilhão Municipal de Vilar', 'https://maps.app.goo.gl/example', 'Direção', NOW(), NOW()),
('b4000000-0000-0000-0000-000000000003', 'CF Lamaçães', 'cf lamacaes', NULL, NULL, 'Direção', NOW(), NOW()),
('b4000000-0000-0000-0000-000000000004', 'AD Ribeira', 'ad ribeira', 'Pavilhão da Ribeira', NULL, 'Direção', NOW(), NOW()),
('b4000000-0000-0000-0000-000000000005', 'G.D. Fontelo', 'g.d. fontelo', NULL, NULL, 'Ricardo Ferreira', NOW(), NOW());

-- Last week (results, one still without a score), this weekend and the next one.
INSERT INTO team_events (id, team_id, type, starts_at, ends_at, time_tbd, created_at, updated_at, updated_by_admin) VALUES
('b5000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'GAME', ((monday - 2) + time '10:00') AT TIME ZONE 'Europe/Lisbon', ((monday - 2) + time '11:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000007', 'GAME', ((monday - 2) + time '15:00') AT TIME ZONE 'Europe/Lisbon', ((monday - 2) + time '17:00') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000003', 'GAME', ((monday - 1) + time '11:00') AT TIME ZONE 'Europe/Lisbon', ((monday - 1) + time '12:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000001', 'GAME', ((monday + 5) + time '10:00') AT TIME ZONE 'Europe/Lisbon', ((monday + 5) + time '11:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000007', 'GAME', ((monday + 5) + time '11:30') AT TIME ZONE 'Europe/Lisbon', ((monday + 5) + time '13:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000006', 'a1000000-0000-0000-0000-000000000003', 'GAME', ((monday + 5) + time '15:00') AT TIME ZONE 'Europe/Lisbon', ((monday + 5) + time '16:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-000000000005', 'GAME', ((monday + 6) + time '12:00') AT TIME ZONE 'Europe/Lisbon', ((monday + 6) + time '13:30') AT TIME ZONE 'Europe/Lisbon', true, NOW(), NOW(), true),
('b5000000-0000-0000-0000-000000000008', 'a1000000-0000-0000-0000-000000000001', 'GAME', ((monday + 12) + time '10:00') AT TIME ZONE 'Europe/Lisbon', ((monday + 12) + time '11:30') AT TIME ZONE 'Europe/Lisbon', false, NOW(), NOW(), true);

INSERT INTO game_details (id, event_id, home_away, opponent, opponent_club_id, official, competition, round, venue, venue_maps_url, status, goals_for, goals_against, set_scores, created_at, updated_at) VALUES
('b6000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000001', 'HOME', 'CF Lamaçães', 'b4000000-0000-0000-0000-000000000003', true, 'Campeonato Distrital Infantis', '5', 'Pavilhão do Colégio das Caldinhas', NULL, 'SCHEDULED', 4, 2, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000002', 'b5000000-0000-0000-0000-000000000002', 'HOME', 'CR Vilar', 'b4000000-0000-0000-0000-000000000002', true, NULL, NULL, 'Pavilhão do Colégio das Caldinhas', NULL, 'SCHEDULED', 3, 1, '[{"pointsFor":25,"pointsAgainst":21},{"pointsFor":22,"pointsAgainst":25},{"pointsFor":25,"pointsAgainst":18},{"pointsFor":25,"pointsAgainst":19}]', NOW(), NOW()),
('b6000000-0000-0000-0000-000000000003', 'b5000000-0000-0000-0000-000000000003', 'AWAY', 'GD Fontelo', 'b4000000-0000-0000-0000-000000000001', true, NULL, NULL, 'Pavilhão Municipal do Fontelo', NULL, 'SCHEDULED', NULL, NULL, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000004', 'b5000000-0000-0000-0000-000000000004', 'HOME', 'GD Fontelo', 'b4000000-0000-0000-0000-000000000001', true, 'Campeonato Distrital Infantis', '6', 'Pavilhão do Colégio das Caldinhas', NULL, 'SCHEDULED', NULL, NULL, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000005', 'b5000000-0000-0000-0000-000000000005', 'AWAY', 'CR Vilar', 'b4000000-0000-0000-0000-000000000002', true, NULL, NULL, 'Pavilhão Municipal de Vilar', 'https://maps.app.goo.gl/example', 'SCHEDULED', NULL, NULL, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000006', 'b5000000-0000-0000-0000-000000000006', 'HOME', 'AD Ribeira', 'b4000000-0000-0000-0000-000000000004', true, NULL, NULL, 'Pavilhão do Colégio das Caldinhas', NULL, 'POSTPONED', NULL, NULL, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000007', 'b5000000-0000-0000-0000-000000000007', 'HOME', 'G.D. Fontelo', 'b4000000-0000-0000-0000-000000000005', false, NULL, NULL, 'Pavilhão do Colégio das Caldinhas', NULL, 'SCHEDULED', NULL, NULL, NULL, NOW(), NOW()),
('b6000000-0000-0000-0000-000000000008', 'b5000000-0000-0000-0000-000000000008', 'AWAY', 'CF Lamaçães', 'b4000000-0000-0000-0000-000000000003', true, 'Campeonato Distrital Infantis', '7', NULL, NULL, 'SCHEDULED', NULL, NULL, NULL, NOW(), NOW());

-- Infantis A's league games belong to its 1.ª Série, so its table has them.
UPDATE game_details SET competition_id = 'b2000000-0000-0000-0000-000000000001', serie = '1.ª Série'
WHERE competition = 'Campeonato Distrital Infantis' AND competition_id IS NULL
  AND EXISTS (SELECT 1 FROM team_competitions WHERE id = 'b2000000-0000-0000-0000-000000000001');
END
$$;

-- The image consent lives on the athlete; give the seeded ones what their enrolment says.
UPDATE athletes a SET image_consent = s.consent_image
FROM enrollment_submissions s WHERE s.athlete_id = a.id AND a.image_consent IS NULL;
