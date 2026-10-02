-- =============================================
-- EQUIPMENT PICKUP EMAIL
-- Records when a "ready for pickup at HQ" email was sent for an order (audit trail;
-- NOT a fulfillment status). Lets admins see who has been notified and avoid double-sends.
-- =============================================
ALTER TABLE equipment_orders
    ADD COLUMN pickup_email_sent_at TIMESTAMPTZ;

-- Email template for the pickup-ready notification. {{recipient_name}} and {{items_list}}
-- are substituted at send time. Column list mirrors the V1 seed (id, template_key,
-- subject, body_html, updated_at) — email_templates has no created_at column.
INSERT INTO email_templates (id, template_key, subject, body_html, updated_at)
VALUES (
    '00000000-0000-0000-0000-00000000000d',
    'EQUIPMENT_PICKUP_READY',
    'ADCCA - A sua encomenda de equipamentos está disponível para levantamento',
    '<h2>Olá {{recipient_name}},</h2><p>A sua encomenda de equipamentos está pronta e disponível para levantamento na sede da ADCCA.</p><h3>Artigos:</h3>{{items_list}}<p>Pode levantar a encomenda durante o horário de funcionamento.</p><p>Obrigado,<br/>ADCCA</p>',
    NOW()
);
