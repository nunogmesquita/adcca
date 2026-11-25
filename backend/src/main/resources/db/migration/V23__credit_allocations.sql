-- How much of each parent credit paid each invoice. A credit can pay several invoices, so the old
-- single parent_credits.applied_invoice_id could not say how much to give back when one of them is
-- cancelled. applied_invoice_id now only links a credit to the paid invoice it compensates.
CREATE TABLE credit_allocations (
    id uuid NOT NULL,
    credit_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT credit_allocations_pkey PRIMARY KEY (id),
    CONSTRAINT credit_allocations_amount_positive CHECK (amount > 0),
    CONSTRAINT credit_allocations_credit_fkey FOREIGN KEY (credit_id) REFERENCES parent_credits(id) ON DELETE CASCADE,
    CONSTRAINT credit_allocations_invoice_fkey FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);
CREATE INDEX idx_credit_allocations_invoice ON credit_allocations (invoice_id);
CREATE INDEX idx_credit_allocations_credit ON credit_allocations (credit_id);

-- Best effort for credits consumed before this table existed: what was used went to the last invoice.
INSERT INTO credit_allocations (id, credit_id, invoice_id, amount)
SELECT gen_random_uuid(), c.id, c.applied_invoice_id, c.amount - c.remaining
FROM parent_credits c
JOIN invoices i ON i.id = c.applied_invoice_id
WHERE c.amount > c.remaining AND i.status <> 'CANCELLED';

UPDATE parent_credits c SET applied_invoice_id = NULL
WHERE c.amount > c.remaining;
