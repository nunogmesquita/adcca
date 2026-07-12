INSERT INTO activities (id, sport, level, season, days, schedule, coach, price, location, type, birth_years, school_years, start_date, note, created_at, updated_at) VALUES
-- FUTSAL
(gen_random_uuid(), 'Futsal', 'Petizes', '2026/2027', '2.ª e 5.ª', '17h15-18h00', 'A definir', '27 EUR/mês', 'Pavilhão', 'main', '2020,2021,2022,2023', 'Amarelos,Azuis,Vermelhos,1.º Ano', '14 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Traquinas', '2026/2027', '3.ª e 6.ª', '17h15-18h15', 'A definir', '27 EUR/mês', 'Pavilhão', 'main', '2018,2019', '2.º Ano,3.º Ano', '1 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Benjamins', '2026/2027', '2.ª, 3.ª e 6.ª', '18h15-19h15', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2016,2017', '4.º Ano,5.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Infantis C', '2026/2027', '2.ª, 4.ª e 6.ª', '2.ª 18h15-19h15|4.ª e 6.ª 19h15-20h15', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2014,2015', '6.º Ano,7.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Infantis B', '2026/2027', '2.ª, 4.ª e 5.ª', '2.ª 19h15-20h15|4.ª 17h15-18h15|5.ª 18h15-19h15', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2014,2015', '6.º Ano,7.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Infantis A', '2026/2027', '2.ª, 4.ª e 5.ª', '2.ª e 5.ª 19h15-20h15|4.ª 18h15-19h15', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2014,2015', '6.º Ano,7.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Iniciados', '2026/2027', '2.ª, 3.ª e 5.ª', '2.ª e 5.ª 20h15-21h15|3.ª 19h15-20h15', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2012,2013', '8.º Ano,9.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Juvenis', '2026/2027', '3.ª, 5.ª e 6.ª', '20h15-21h30', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2010,2011', '10.º Ano,11.º Ano', '1 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Futsal', 'Juniores', '2026/2027', '3.ª, 4.ª e 6.ª', '20h15-21h30', 'A definir', '28 EUR/mês', 'Pavilhão', 'main', '2008,2009', '12.º Ano,1.º Ano Fac.', '1 Set', NULL, NOW(), NOW()),
-- VOLEIBOL
(gen_random_uuid(), 'Voleibol', 'Minis A', '2026/2027', '2.ª e 5.ª', '17h15-18h15', 'Prof. António', '27 EUR/mês', 'Pavilhão', 'main', '2016,2017,2018', '3.º Ano,4.º Ano,5.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Voleibol', 'Minis B', '2026/2027', '2.ª e 5.ª', '17h15-18h15', 'Prof. Sílvia', '27 EUR/mês', 'Pavilhão', 'main', '2014,2015', '6.º Ano,7.º Ano', '31 Ago', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Voleibol', 'Infantis', '2026/2027', '3.ª e 5.ª', '3.ª 17h15-19h15|5.ª 18h15-20h15', 'Prof. Sílvia', '28 EUR/mês', 'Pavilhão', 'main', '2013', '8.º Ano', '1 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Voleibol', 'Iniciadas', '2026/2027', '2.ª, 4.ª e 6.ª', '2.ª 19h15-21h15|4.ª e 6.ª 18h15-20h15', 'Sara Guimarães', '28 EUR/mês', 'Pavilhão', 'main', '2012', '9.º Ano', '31 Ago', NULL, NOW(), NOW()),
-- XADREZ
(gen_random_uuid(), 'Xadrez', 'Iniciação', '2026/2027', '3.ª e 5.ª', '17h15-18h15', 'Prof. Fernando Az.', '27 EUR/mês', 'Sala ADCCA', 'main', '2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano,5.º Ano,6.º Ano,7.º Ano,8.º Ano,9.º Ano,10.º Ano,11.º Ano,12.º Ano', '1 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Xadrez', 'Competição', '2026/2027', '3.ª e 5.ª', '18h15-19h30', 'Prof. Fernando Az.', '27 EUR/mês', 'Sala ADCCA', 'main', '2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano,5.º Ano,6.º Ano,7.º Ano,8.º Ano,9.º Ano,10.º Ano,11.º Ano,12.º Ano', '1 Set', NULL, NOW(), NOW()),
-- DANÇA CRIATIVA
(gen_random_uuid(), 'Dança Criativa', 'Iniciação (Amarelos e Azuis)', '2026/2027', '5.ª', '17h15-18h15', 'Protocolo c/ Escola Groove', '25 EUR/mês', 'Ginásio Pequeno', 'main', '2022,2023', 'Amarelos,Azuis', '1 Out', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Dança Criativa', 'Iniciação (Vermelhos)', '2026/2027', '3.ª', '17h15-18h15', 'Protocolo c/ Escola Groove', '25 EUR/mês', 'Ginásio Pequeno', 'main', '2021', 'Vermelhos', '29 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Dança Criativa', 'Iniciação (1.º CEB)', '2026/2027', '6.ª', '17h15-18h15', 'Protocolo c/ Escola Groove', '25 EUR/mês', 'Ginásio Pequeno', 'main', '2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano', '2 Out', NULL, NOW(), NOW()),
-- GINÁSTICA
(gen_random_uuid(), 'Ginástica', 'Amarelos, Azuis e Vermelhos', '2026/2027', '2.ª', '17h30-18h15', 'Marta Carneiro', '25 EUR/mês', 'Ginásio Pequeno', 'main', '2021,2022,2023', 'Amarelos,Azuis,Vermelhos', '28 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Ginástica', '1.º CEB', '2026/2027', '4.ª', '16h45-17h45', 'Marta Carneiro', '25 EUR/mês', 'Ginásio Pequeno', 'main', '2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano', '30 Set', NULL, NOW(), NOW()),
-- ADAPTAÇÃO AO MEIO AQUÁTICO
(gen_random_uuid(), 'Adapt. Meio Aquático', 'Bebés (Verdes e Laranjas)', '2026/2027', '4.ª', '16h45-17h30', 'Prof. António', '25 EUR/mês', 'Piscina das Termas', 'main', '2024,2025,2026', 'Verdes,Laranjas', '30 Set', 'Obrigatória a presença de um adulto na piscina com a criança.', NOW(), NOW()),
(gen_random_uuid(), 'Adapt. Meio Aquático', 'Iniciação (Amarelos e Azuis)', '2026/2027', '4.ª', '17h30-18h15', 'Prof. António', '25 EUR/mês', 'Piscina das Termas', 'main', '2022,2023', 'Amarelos,Azuis', '30 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Adapt. Meio Aquático', 'Avançado (Vermelhos)', '2026/2027', '4.ª', '18h15-19h00', 'Prof. António', '25 EUR/mês', 'Piscina das Termas', 'main', '2021', 'Vermelhos', '30 Set', NULL, NOW(), NOW()),
-- PROJETO HOOPI
(gen_random_uuid(), 'Patinagem', 'Vou Patinar!', '2026/2027', '4.ª Feira', '15h15-16h45', 'Ana Luzia / Ricardo Moreira', '25 EUR/mês', 'Pavilhão', 'hoopi', '2015,2016,2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano,5.º Ano,6.º Ano', '30 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Ténis', 'Vou Jogar! (5.º e 6.º ano)', '2026/2027', '4.ª Feira', '14h15-15h00', 'Escola de Ténis Além Rio', '25 EUR/mês', 'Pavilhão / Campo exterior', 'hoopi', '2015,2016', '5.º Ano,6.º Ano', '30 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Ténis', 'Vou Jogar! (3.º e 4.º ano)', '2026/2027', '4.ª Feira', '15h15-15h45', 'Escola de Ténis Além Rio', '25 EUR/mês', 'Pavilhão / Campo exterior', 'hoopi', '2017,2018', '3.º Ano,4.º Ano', '30 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Ténis', 'Vou Jogar! (1.º e 2.º ano)', '2026/2027', '4.ª Feira', '16h00-16h45', 'Escola de Ténis Além Rio', '25 EUR/mês', 'Pavilhão / Campo exterior', 'hoopi', '2019,2020', '1.º Ano,2.º Ano', '30 Set', NULL, NOW(), NOW()),
(gen_random_uuid(), 'Xadrez', 'Vou Jogar! Xadrez', '2026/2027', '4.ª Feira', '15h15-16h45', 'Catarina Machado', '25 EUR/mês', 'Sala Xadrez', 'hoopi', '2015,2016,2017,2018,2019,2020', '1.º Ano,2.º Ano,3.º Ano,4.º Ano,5.º Ano,6.º Ano', '30 Set', NULL, NOW(), NOW());
