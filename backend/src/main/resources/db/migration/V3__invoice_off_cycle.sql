-- Marks invoices generated off the monthly batch cycle (e.g. the catch-up invoice for an athlete
-- who enrolls after the payment run) so they are distinguishable from regular monthly invoices.
ALTER TABLE invoices
    ADD COLUMN off_cycle BOOLEAN NOT NULL DEFAULT FALSE;
