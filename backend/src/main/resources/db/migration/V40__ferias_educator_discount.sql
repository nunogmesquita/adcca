-- Férias discount for children of educators of the Colégio. The edition may offer a percentage;
-- it never adds up with the sibling discount: a booking gets whichever is bigger. An athlete's
-- answer comes from their record; a new child's is claimed on the form and checked by the admin.
ALTER TABLE ferias_desportivas_editions ADD COLUMN educator_discount_percent numeric(5, 2);

ALTER TABLE ferias_desportivas_enrollments
    ADD COLUMN educator_discount boolean NOT NULL DEFAULT false,
    ADD COLUMN educator_discount_percent numeric(5, 2),
    -- PENDING (claimed on the form), CONFIRMED, REJECTED; null when not claimed.
    ADD COLUMN educator_claim_status character varying(20);
