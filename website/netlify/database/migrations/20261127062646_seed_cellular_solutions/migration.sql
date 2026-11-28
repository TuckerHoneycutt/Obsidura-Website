-- Data migration: the Cellular Solutions deployment, which predates the portal.
-- Source: Dev/cum/_ext/_wt-cell-main/pantheon.yaml (hosts.dense-prod) and its README.
-- A member signing up with an email in deployment_members is linked once its Kratos accepts their password.
INSERT INTO deployments (name, company, host_name, site_url, provider, status, notes)
VALUES ('Cellular Solutions', 'cellular-solutions', 'dense-prod', 'https://cellular.obsidura.com', 'netcup', 'active',
        'Netcup VPS v2202611435585559549.supersrv.de (159.195.236.97). Stood up 2026-11-14, before the portal.')
ON CONFLICT (company) DO NOTHING;

-- TODO: the owner's sign-in email, from the deployment's Kratos (`kratos list identities`). Unconfirmed.
-- INSERT INTO deployment_members (deployment_id, email, role)
-- SELECT id, 'owner@example.com', 'operator' FROM deployments WHERE company = 'cellular-solutions'
-- ON CONFLICT DO NOTHING;
