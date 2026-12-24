-- Our own payment page (/pagar/<token>): every invoice gets an unguessable token, the existing ones too.
ALTER TABLE invoices
    ADD COLUMN payment_token varchar(64) NOT NULL
        DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    ADD CONSTRAINT invoices_payment_token_key UNIQUE (payment_token);

-- The last digits of the number an MB WAY request went to, so the page can say which phone to look at.
ALTER TABLE ifthenpay_transactions
    ADD COLUMN payer_phone_end varchar(3);

-- The status check looks for requests still waiting; there are only ever a few.
CREATE INDEX idx_ifthenpay_transactions_mbway_waiting ON ifthenpay_transactions (created_at)
    WHERE method = 'MBWAY_DIRECT' AND status = 'PENDING';
