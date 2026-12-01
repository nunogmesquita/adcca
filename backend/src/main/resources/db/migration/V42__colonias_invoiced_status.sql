-- Colónias places were never marked INVOICED once billed, so they stayed "pending purchases" of
-- their EE forever (blocking archiving and erasure). Places on a live invoice are now INVOICED.
UPDATE colonias_enrollments ce
SET status = 'INVOICED'
WHERE ce.status = 'PENDING'
  AND EXISTS (
      SELECT 1
      FROM invoice_line_items li
      JOIN invoices i ON i.id = li.invoice_id
      WHERE li.colonias_enrollment_id = ce.id
        AND i.status <> 'CANCELLED'
  );
