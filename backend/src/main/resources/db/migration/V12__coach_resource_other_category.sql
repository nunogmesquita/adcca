-- Documentation that fits no other category goes under "Outros".
ALTER TABLE coach_resources DROP CONSTRAINT coach_resources_category_check;
ALTER TABLE coach_resources ADD CONSTRAINT coach_resources_category_check
    CHECK (category IN ('TRAINING', 'GOALKEEPER', 'PHYSICAL', 'HEALTH', 'REGULATIONS', 'OTHER'));
