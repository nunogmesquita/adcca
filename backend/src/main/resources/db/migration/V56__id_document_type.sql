-- EEs and athletes may hold a residence permit or a passport instead of a Cartão de Cidadão. The
-- `cc` column keeps the number of whichever document this names; every number on file is a CC.
ALTER TABLE parents ADD COLUMN id_document_type VARCHAR(20) NOT NULL DEFAULT 'CITIZEN_CARD';
ALTER TABLE athletes ADD COLUMN id_document_type VARCHAR(20) NOT NULL DEFAULT 'CITIZEN_CARD';
