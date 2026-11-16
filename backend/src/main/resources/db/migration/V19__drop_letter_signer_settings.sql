-- Ofícios no longer have a default signer in Configurações: each template or document names its
-- own. Issued documents already carry theirs (it was written in when they were issued).
ALTER TABLE association_settings
    DROP COLUMN letter_signer_name,
    DROP COLUMN letter_signer_role;
