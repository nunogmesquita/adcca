-- A Férias Desportivas day the club marks as closed (24/31 December, the municipal holiday, an outing):
-- it can't be booked and doesn't count towards a full week or the full edition. National holidays are
-- computed, never stored.
ALTER TABLE ferias_desportivas_daily_programs ADD COLUMN closed boolean NOT NULL DEFAULT false;
