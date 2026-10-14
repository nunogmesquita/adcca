-- When an admin last emailed the parent asking for a new CC. Shown in the bell ("Pedido enviado
-- em ...") and keeps recently requested CCs out of the badge count. Cleared when cc_validity changes.
ALTER TABLE athletes
    ADD COLUMN cc_renewal_requested_at TIMESTAMPTZ;
