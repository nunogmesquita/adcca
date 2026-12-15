-- An EE has no address of their own: the address belongs to the athlete. The EE copy (taken from
-- the first enrolment form) is dropped, with it the EE portal field, the export columns and the
-- payer address on receipts and payment notes.
ALTER TABLE parents
    DROP COLUMN address,
    DROP COLUMN postal_code,
    DROP COLUMN city;
