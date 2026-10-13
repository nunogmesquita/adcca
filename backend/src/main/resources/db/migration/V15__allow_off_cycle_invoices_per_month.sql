-- One regular (batch) invoice per parent and month, but any number of off-cycle ones.
-- The catch-up invoice for a late joiner is a second invoice for a month the parent may already
-- have been billed for; the old UNIQUE (parent_id, reference_month) made that insert fail.
ALTER TABLE invoices DROP CONSTRAINT invoices_parent_id_reference_month_key;

CREATE UNIQUE INDEX invoices_parent_month_regular_key
    ON invoices (parent_id, reference_month)
    WHERE off_cycle = FALSE;
