-- Data migration: a demo login for showing the portal on the live site (owner's request, 2026-11-28).
-- test_user@obsidura.com / obsidura, with an organization and one sample deployment whose console is the dev
-- control console. The password is weak and publicly known: delete this account before real customers arrive:
--   DELETE FROM organizations WHERE owner_user_id = (SELECT id FROM users WHERE email = 'test_user@obsidura.com');
--   DELETE FROM deployments WHERE company = 'demo-test-organization';
--   DELETE FROM users WHERE email = 'test_user@obsidura.com';
INSERT INTO users (email, name, password_hash, password_source, email_verified_at)
VALUES ('test_user@obsidura.com', 'Test User',
        '$2b$12$OXChrTUMU6mEmSPIB.AS1.iL0ZLkihAg.lnxwLlpJRrsAO3ePS1MS', 'local', now())
ON CONFLICT (email) DO NOTHING;
--> statement-breakpoint
INSERT INTO organizations (name, owner_user_id)
SELECT 'Test Organization', id FROM users WHERE email = 'test_user@obsidura.com'
ON CONFLICT (owner_user_id) DO NOTHING;
--> statement-breakpoint
INSERT INTO deployments (organization_id, name, company, host_name, site_url, provider, status, notes)
SELECT o.id, 'Test deployment', 'demo-test-organization', 'superserver',
       'https://superserver.tailc67a98.ts.net:18443', 'netcup', 'active', 'Demo deployment for the test account.'
FROM organizations o JOIN users u ON u.id = o.owner_user_id
WHERE u.email = 'test_user@obsidura.com'
ON CONFLICT (company) DO NOTHING;
--> statement-breakpoint
INSERT INTO deployment_members (deployment_id, email, role)
SELECT id, 'test_user@obsidura.com', 'operator' FROM deployments WHERE company = 'demo-test-organization'
ON CONFLICT DO NOTHING;
