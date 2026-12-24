-- An ifthenpay payment pays an invoice or a Loja order, never both and never neither.
ALTER TABLE ifthenpay_transactions
    ALTER COLUMN invoice_id DROP NOT NULL,
    ADD COLUMN shop_order_id uuid REFERENCES shop_orders (id),
    ADD CONSTRAINT ifthenpay_transactions_one_target CHECK (num_nonnulls(invoice_id, shop_order_id) = 1);

CREATE INDEX idx_ifthenpay_transactions_shop_order_id ON ifthenpay_transactions (shop_order_id);
