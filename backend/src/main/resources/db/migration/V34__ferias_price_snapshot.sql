-- The rates a Férias booking was made at, so later changes to it (days added or removed) are priced
-- as when it was booked, whatever the edition's prices are by then.
ALTER TABLE ferias_desportivas_enrollments
    ADD COLUMN price_per_day numeric(10, 2),
    ADD COLUMN price_per_week numeric(10, 2),
    ADD COLUMN price_per_edition numeric(10, 2);

UPDATE ferias_desportivas_enrollments e
SET price_per_day = CASE WHEN e.is_adcca_athlete THEN ed.price_per_day_athlete ELSE ed.price_per_day_non_athlete END,
    price_per_week = CASE WHEN e.is_adcca_athlete THEN ed.price_per_week_athlete ELSE ed.price_per_week_non_athlete END,
    price_per_edition = CASE WHEN e.is_adcca_athlete THEN ed.price_per_edition_athlete
                             ELSE ed.price_per_edition_non_athlete END
FROM ferias_desportivas_editions ed
WHERE ed.id = e.edition_id;
