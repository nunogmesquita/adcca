-- Money owed back by hand, now for any summer camp: Férias bookings and, later, Colónias places.
-- `source` tells a refund for a smaller booking (REDUCTION: counts against what was billed) from a
-- payment made on a reference that was no longer valid (SUPERSEDED_PAYMENT: that money never
-- reached an invoice line). A booking with refunds can no longer be deleted with them.
ALTER TABLE ferias_refunds RENAME TO camp_refunds;
ALTER TABLE camp_refunds RENAME COLUMN enrollment_id TO ferias_enrollment_id;
ALTER TABLE camp_refunds ALTER COLUMN ferias_enrollment_id DROP NOT NULL;
ALTER TABLE camp_refunds DROP CONSTRAINT ferias_refunds_enrollment_id_fkey;
ALTER TABLE camp_refunds
    ADD CONSTRAINT fk_camp_refunds_ferias_enrollment
        FOREIGN KEY (ferias_enrollment_id) REFERENCES ferias_desportivas_enrollments (id);
ALTER TABLE camp_refunds
    ADD COLUMN colonias_enrollment_id uuid
        CONSTRAINT fk_camp_refunds_colonias_enrollment REFERENCES colonias_enrollments (id);
ALTER TABLE camp_refunds
    ADD CONSTRAINT ck_camp_refunds_one_enrollment
        CHECK (num_nonnulls(ferias_enrollment_id, colonias_enrollment_id) = 1);

ALTER TABLE camp_refunds ADD COLUMN source character varying(20) NOT NULL DEFAULT 'REDUCTION';
UPDATE camp_refunds SET source = 'SUPERSEDED_PAYMENT' WHERE reason LIKE 'Pagamento % sem efeito:%';
ALTER TABLE camp_refunds ALTER COLUMN source DROP DEFAULT;
ALTER TABLE camp_refunds
    ADD CONSTRAINT ck_camp_refunds_source CHECK (source IN ('REDUCTION', 'SUPERSEDED_PAYMENT'));

ALTER INDEX idx_ferias_refunds_enrollment RENAME TO idx_camp_refunds_ferias_enrollment;
ALTER INDEX idx_ferias_refunds_pending RENAME TO idx_camp_refunds_pending;
CREATE INDEX idx_camp_refunds_colonias_enrollment ON camp_refunds (colonias_enrollment_id);
ALTER TABLE camp_refunds RENAME CONSTRAINT ferias_refunds_pkey TO camp_refunds_pkey;
ALTER TABLE camp_refunds RENAME CONSTRAINT ferias_refunds_amount_check TO camp_refunds_amount_check;
