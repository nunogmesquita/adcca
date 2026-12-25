-- The last "Novidades" entry each account has read in each portal, so the notice is the same on every
-- device. The account is the Cognito id for admins and coaches, and the parent's id for parents and
-- co-guardians. The entries themselves are part of the site, not of the database.
CREATE TABLE whats_new_reads (
    account    varchar(64) NOT NULL,
    portal     varchar(10) NOT NULL CHECK (portal IN ('ADMIN', 'COACH', 'PARENT')),
    last_entry integer     NOT NULL CHECK (last_entry > 0),
    read_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account, portal)
);
