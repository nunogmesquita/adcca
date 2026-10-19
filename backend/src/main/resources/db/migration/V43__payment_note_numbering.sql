-- =============================================
-- PAYMENT NOTE NUMBERING
-- The Nota de Pagamento has its own "YYYY/N" series, separate from receipts: it starts at 1 and
-- resets every 1 January. Same mechanism as receipt_number_counter (atomic upsert per year).
-- =============================================
CREATE TABLE payment_note_number_counter (
    year        INTEGER PRIMARY KEY,
    last_number INTEGER NOT NULL
);

ALTER TABLE invoices
    ADD COLUMN payment_note_number   VARCHAR(20),
    ADD COLUMN payment_note_year     INTEGER,
    ADD COLUMN payment_note_sequence INTEGER;

CREATE UNIQUE INDEX ux_invoices_payment_note_number ON invoices (payment_note_number)
    WHERE payment_note_number IS NOT NULL;
