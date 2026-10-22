-- System categories are identified by system_key instead of the old is_default flag.
-- HONORARIOS is the existing cost category used by coach payments; the revenue ones mirror the
-- invoice line item types so the financial report can break paid invoices down by category.
ALTER TABLE financial_categories ADD COLUMN system_key VARCHAR(30);

UPDATE financial_categories SET system_key = 'HONORARIOS'
WHERE id = '20000000-0000-0000-0000-000000000005';

-- A category an admin already created with the same name takes the key over instead of clashing
-- with UNIQUE (name, type).
UPDATE financial_categories c SET system_key = k.system_key
FROM (VALUES
    ('MONTHLY_FEE', 'Mensalidades'),
    ('ENROLLMENT_FEE', 'Taxa de Inscrição'),
    ('INSURANCE', 'Seguro'),
    ('EQUIPMENT', 'Equipamento'),
    ('FERIAS_DESPORTIVAS', 'Férias Desportivas'),
    ('COLONIAS', 'Colónias')
) AS k(system_key, name)
WHERE c.name = k.name AND c.type = 'REVENUE';

INSERT INTO financial_categories (id, name, type, system_key, created_at, updated_at)
SELECT gen_random_uuid(), k.name, 'REVENUE', k.system_key, NOW(), NOW()
FROM (VALUES
    ('MONTHLY_FEE', 'Mensalidades'),
    ('ENROLLMENT_FEE', 'Taxa de Inscrição'),
    ('INSURANCE', 'Seguro'),
    ('EQUIPMENT', 'Equipamento'),
    ('FERIAS_DESPORTIVAS', 'Férias Desportivas'),
    ('COLONIAS', 'Colónias')
) AS k(system_key, name)
WHERE NOT EXISTS (SELECT 1 FROM financial_categories c WHERE c.system_key = k.system_key);

ALTER TABLE financial_categories ADD CONSTRAINT uq_financial_categories_system_key UNIQUE (system_key);
ALTER TABLE financial_categories DROP COLUMN is_default;
