-- =============================================
-- INVOICE DUE DATE AND REMINDER TRACKING
-- due_date is printed as "Vencimento" and also drives overdue and reminders: it is set when the
-- invoice is first sent (sent date + payment_due_days). last_reminder_at lets the daily job
-- space reminders by an interval instead of a fixed day of the month.
-- =============================================
ALTER TABLE invoices
    ADD COLUMN due_date         DATE,
    ADD COLUMN last_reminder_at TIMESTAMPTZ;

-- Invoices already sent before this migration keep the old rule: due on the payment day of the
-- month of their send date (never earlier than the send date itself).
UPDATE invoices i
SET due_date = GREATEST(
    i.sent_at::date,
    make_date(
        EXTRACT(YEAR FROM i.sent_at)::int,
        EXTRACT(MONTH FROM i.sent_at)::int,
        LEAST((SELECT payment_day_of_month FROM association_settings WHERE id = 1), 28)
    )
)
WHERE i.sent_at IS NOT NULL;
