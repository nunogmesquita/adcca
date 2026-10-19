-- =============================================
-- PAYMENT LIFECYCLE SETTINGS
-- payment_due_days:               days from sending an invoice to its Vencimento.
-- payment_grace_days:             days after Vencimento during which the payment references stay valid.
-- payment_reminder_interval_days: days between reminders once an invoice is overdue.
-- =============================================
ALTER TABLE association_settings
    ADD COLUMN payment_due_days                 INTEGER NOT NULL DEFAULT 8,
    ADD COLUMN payment_grace_days               INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN payment_reminder_interval_days   INTEGER NOT NULL DEFAULT 15;
