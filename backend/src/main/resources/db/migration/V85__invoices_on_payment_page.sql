-- Whether invoices are paid on our own page (/pagar/<token>) instead of the ifthenpay link. Off until
-- the club has seen real payments go through the page.
ALTER TABLE association_settings
    ADD COLUMN invoices_on_payment_page boolean NOT NULL DEFAULT false;
