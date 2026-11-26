-- Edition price tiers were replaced by the flat per-day / per-week prices on the edition.
-- Nothing reads or writes them any more; enrollments keep their own price breakdown.
DROP TABLE ferias_desportivas_price_tiers;
