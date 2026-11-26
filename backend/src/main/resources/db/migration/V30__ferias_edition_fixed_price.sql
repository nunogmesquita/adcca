-- Optional fixed price for booking every day of an edition (a discount on the day/week prices).
ALTER TABLE ferias_desportivas_editions
    ADD COLUMN price_per_edition_athlete numeric(10,2),
    ADD COLUMN price_per_edition_non_athlete numeric(10,2);
