-- =============================================
-- RECEIPT NUMBERING
-- Legal receipts need a gapless, per-year counter rendered as "YYYY/NNNN" that resets on
-- 1 January. A plain Postgres SEQUENCE cannot reset per year nor honour an admin-configurable
-- starting number, so numbering is held in a per-year counter table and allocated atomically
-- with INSERT ... ON CONFLICT DO UPDATE ... RETURNING (a single statement; the row lock on the
-- year serializes concurrent webhook transactions).
-- =============================================

-- Admin-configurable first receipt number applied the first time a given year is used.
ALTER TABLE association_settings
    ADD COLUMN receipt_number_start INTEGER NOT NULL DEFAULT 1;

-- One row per calendar year; last_number is the most recently allocated sequence value.
CREATE TABLE receipt_number_counter (
    year        INTEGER PRIMARY KEY,
    last_number INTEGER NOT NULL
);

-- Allocated receipt identity, stored on the invoice once it is paid.
-- receipt_number is the full formatted value (e.g. "2025/3081"); the year/seq components are
-- kept too so reports can filter/sort without parsing the string.
ALTER TABLE invoices
    ADD COLUMN receipt_number     VARCHAR(20),
    ADD COLUMN receipt_year       INTEGER,
    ADD COLUMN receipt_sequence   INTEGER;

-- A receipt number, once allocated, is unique forever.
CREATE UNIQUE INDEX ux_invoices_receipt_number ON invoices (receipt_number)
    WHERE receipt_number IS NOT NULL;
