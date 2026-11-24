-- One live regular invoice per parent and month: a cancelled one no longer blocks its replacement.
DROP INDEX invoices_parent_month_regular_key;
CREATE UNIQUE INDEX invoices_parent_month_regular_key ON invoices (parent_id, reference_month)
    WHERE off_cycle = false AND status <> 'CANCELLED';
