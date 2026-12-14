-- The monthly discount for a son or daughter of an educator of the Colégio, set by the admin like
-- the sibling discount. It starts at 0% so no fee changes until the admin sets it, and stacks with
-- no other discount until the admin says so.
ALTER TABLE association_settings
    ADD COLUMN educator_child_discount numeric(5, 2) NOT NULL DEFAULT 0,
    ADD COLUMN sibling_educator_child_cumulative boolean NOT NULL DEFAULT false,
    ADD COLUMN multi_activity_educator_child_cumulative boolean NOT NULL DEFAULT false,
    ADD COLUMN coach_child_educator_child_cumulative boolean NOT NULL DEFAULT false;

-- A parent's "filho/a de educador/a" on the enrolment or renewal form: it counts at once, and the
-- admin bell lists it until an admin confirms or rejects it.
ALTER TABLE athletes
    ADD COLUMN educator_child_claim_pending boolean NOT NULL DEFAULT false;
