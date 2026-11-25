-- Indexes on foreign keys the billing and deletion paths filter by, which had none.
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_enrollment ON invoice_line_items (enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_colonias ON invoice_line_items (colonias_enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_ferias ON invoice_line_items (ferias_desportivas_enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_equipment ON invoice_line_items (equipment_order_id);
CREATE INDEX IF NOT EXISTS idx_colonias_enrollments_parent ON colonias_enrollments (parent_id);
CREATE INDEX IF NOT EXISTS idx_colonias_enrollments_athlete ON colonias_enrollments (athlete_id);
CREATE INDEX IF NOT EXISTS idx_ferias_desportivas_enrollments_athlete ON ferias_desportivas_enrollments (athlete_id);
CREATE INDEX IF NOT EXISTS idx_equipment_orders_athlete ON equipment_orders (athlete_id);
