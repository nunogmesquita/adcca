-- Whether the athlete is the son or daughter of an educator (teacher or staff) of the Colégio das
-- Caldinhas. Asked when an athlete is created; athletes already on record start as "no" and the
-- admin corrects them. Used for the Férias Desportivas educator discount.
ALTER TABLE athletes ADD COLUMN is_educator_child boolean NOT NULL DEFAULT false;
