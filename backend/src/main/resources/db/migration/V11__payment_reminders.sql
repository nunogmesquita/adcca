-- Task 7: automated + manual payment reminders.

-- Day of month on which the reminder job runs (defaults to the 20th). NOT NULL with a default so
-- the pre-existing singleton association_settings row (id = 1) gets a value.
ALTER TABLE association_settings
    ADD COLUMN payment_reminder_day_of_month INT NOT NULL DEFAULT 20;

-- Reminder email template. Uses the same {{...}} placeholders as PAYMENT_NOTIFICATION so it can be
-- rendered by EmailService.renderTemplate. Column list mirrors the V1 seed (id, template_key,
-- subject, body_html, updated_at) — email_templates has no created_at column.
INSERT INTO email_templates (id, template_key, subject, body_html, updated_at) VALUES
    ('00000000-0000-0000-0000-00000000000b', 'PAYMENT_REMINDER',
     'ADCCA - Lembrete de pagamento {{month}}',
     '<h2>Olá {{parent_name}},</h2><p>Lembramos que o pagamento referente ao mês de <strong>{{month}}</strong> continua por regularizar:</p>{{line_items_table}}<p><strong>Total em dívida: {{net_amount}} EUR</strong></p>{{#credit_applied}}<p>Crédito aplicado: -{{credit_applied}} EUR</p>{{/credit_applied}}<p><a href="{{pay_link}}">Efetuar pagamento</a></p><p>Caso já tenha efetuado o pagamento, por favor ignore este email.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW());
