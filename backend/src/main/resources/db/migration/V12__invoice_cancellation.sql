-- Task 9: admin cancel/void invoice.

-- Email template sent to the parent when an invoice is cancelled. Reuses the {{parent_name}} and
-- {{month}} placeholders rendered by EmailService.renderTemplate. Column list mirrors the V1 seed
-- (id, template_key, subject, body_html, updated_at) — email_templates has no created_at column.
INSERT INTO email_templates (id, template_key, subject, body_html, updated_at) VALUES
    ('00000000-0000-0000-0000-00000000000c', 'INVOICE_CANCELLED',
     'ADCCA - Fatura anulada {{month}}',
     '<h2>Olá {{parent_name}},</h2><p>Informamos que a fatura referente ao mês de <strong>{{month}}</strong> foi anulada e não deverá ser paga.</p>{{#credit_applied}}<p>O crédito que havia sido aplicado nesta fatura ({{credit_applied}} EUR) foi reposto na sua conta.</p>{{/credit_applied}}<p>Em caso de dúvida, contacte-nos.</p><p>Obrigado,<br/>ADCCA</p>',
     NOW());
