-- =============================================
-- RECEIPT FIELDS
-- Adds the data needed to render a legal-style PDF receipt (Recibo):
--   * payer postal address on the parent (shown in the "Exmo.(a) Sr.(a)" block)
--   * per-line VAT rate and discount on invoice line items (shown in the IVA / Desc.
--     columns and rolled into the Sumário)
-- Receipt numbering (sequence + invoice column) lands in a later migration.
-- =============================================

-- Parent payer address (all nullable: pre-existing parents may not have it yet).
ALTER TABLE parents
    ADD COLUMN address     VARCHAR(255),
    ADD COLUMN postal_code VARCHAR(20),
    ADD COLUMN city        VARCHAR(120);

-- Per-line VAT rate (percentage, e.g. 23.00) and discount amount (currency).
-- ADCCA fees are currently exempt, so both default to 0.
ALTER TABLE invoice_line_items
    ADD COLUMN vat_rate DECIMAL(5,2)  NOT NULL DEFAULT 0,
    ADD COLUMN discount DECIMAL(10,2) NOT NULL DEFAULT 0;
