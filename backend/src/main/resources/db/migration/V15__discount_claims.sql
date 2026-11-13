-- A parent's "tem irmãos" / "filho(a) de treinador" on the enrolment form that the club's records
-- could not confirm. The admin bell lists it until an admin links the sibling or coach, or rejects it.
ALTER TABLE athletes
    ADD COLUMN sibling_claim_pending boolean NOT NULL DEFAULT false,
    ADD COLUMN coach_child_claim_pending boolean NOT NULL DEFAULT false;
