-- Two coaching licences instead of one: the TPTD (cédula) and the UEFA licence, each with its own
-- validity. The single licence number and validity become the TPTD's. The old Grau I-IV has no
-- equivalent (UEFA grades are C, B, A and Pro), so it is dropped; it held test data only.
ALTER TABLE coaches
    ADD COLUMN tptd_number VARCHAR(30),
    ADD COLUMN tptd_valid_until DATE,
    ADD COLUMN uefa_grade VARCHAR(10),
    ADD COLUMN uefa_valid_until DATE;

UPDATE coaches SET tptd_number = license_number, tptd_valid_until = license_valid_until;

ALTER TABLE coaches
    DROP COLUMN license_number,
    DROP COLUMN license_level,
    DROP COLUMN license_valid_until;

-- The one coach certificate was the TPTD cédula.
UPDATE documents SET doc_type = 'TPTD_CERTIFICATE'
WHERE entity_type = 'COACH' AND doc_type = 'COACH_CERTIFICATE';
