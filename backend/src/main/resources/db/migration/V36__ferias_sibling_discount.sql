-- Férias sibling discount. An edition may offer a percentage off for brothers and sisters booked in
-- it; the parent claims it on the form and gets it straight away, and the admin then links the
-- siblings (or rejects the claim). Each booking keeps the percentage it was given and its price
-- before the discount.
ALTER TABLE ferias_desportivas_editions ADD COLUMN sibling_discount_percent numeric(5, 2);

ALTER TABLE ferias_desportivas_enrollments
    ADD COLUMN sibling_discount boolean NOT NULL DEFAULT false,
    ADD COLUMN discount_percent numeric(5, 2),
    ADD COLUMN gross_amount numeric(10, 2),
    -- PENDING (claimed, not checked), LINKED (siblings linked), REJECTED; null when never claimed.
    ADD COLUMN sibling_claim_status character varying(20),
    -- Bookings of brothers and sisters in the same edition share it.
    ADD COLUMN sibling_group_id uuid;

CREATE INDEX idx_ferias_enrollments_sibling_group ON ferias_desportivas_enrollments (sibling_group_id);
