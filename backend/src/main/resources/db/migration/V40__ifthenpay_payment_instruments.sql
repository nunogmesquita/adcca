-- =============================================
-- IFTHENPAY PAYMENT INSTRUMENTS
-- An ifthenpay_transactions row is now one payable instrument of an invoice: a Multibanco
-- reference (entity + reference) or an MB WAY Pay By Link. An invoice can have several over its
-- life (a new pair whenever the amount changes or the old one expires), so each one stores the
-- amount it was issued for and the callback is validated against that, not against the invoice.
-- =============================================

-- ifthenpay needs a numeric order id (the Pay By Link id is numeric, max 15 digits). One shared
-- sequence hands out ids that are unique across instruments; it starts well above the 9000xx
-- ids used for the manual smoke tests.
CREATE SEQUENCE ifthenpay_order_seq START WITH 100000;

ALTER TABLE ifthenpay_transactions
    ADD COLUMN method      VARCHAR(20)   NOT NULL DEFAULT 'MBWAY_LINK',
    ADD COLUMN amount      NUMERIC(10,2),
    ADD COLUMN entity      VARCHAR(10),
    ADD COLUMN reference   VARCHAR(20),
    ADD COLUMN request_id  VARCHAR(100),
    ADD COLUMN pin_code    VARCHAR(30),
    ADD COLUMN expires_at  TIMESTAMPTZ,
    ADD COLUMN paid_at     TIMESTAMPTZ;

-- Rows from before this migration were issued for the invoice's net amount.
UPDATE ifthenpay_transactions t
SET amount = i.net_amount
FROM invoices i
WHERE i.id = t.invoice_id;

ALTER TABLE ifthenpay_transactions
    ALTER COLUMN amount SET NOT NULL,
    ALTER COLUMN method DROP DEFAULT;

-- The callback looks the instrument up by order id, so it must identify exactly one row.
DROP INDEX idx_ifthenpay_transactions_order_id;
CREATE UNIQUE INDEX ux_ifthenpay_transactions_order_id ON ifthenpay_transactions (order_id);
