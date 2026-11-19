-- Orders completed before line deliveries were tracked: every line counts as handed over, date unknown.
UPDATE equipment_orders o
SET items = (
    SELECT COALESCE(jsonb_agg(line || '{"delivered": true}'::jsonb ORDER BY idx), '[]'::jsonb)
    FROM jsonb_array_elements(o.items) WITH ORDINALITY AS t(line, idx)
)
WHERE o.status = 'COMPLETED';
