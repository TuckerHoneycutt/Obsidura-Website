-- Data migration (owner's request, 2026-11-29): take tucker@obsidura.com off the archive mailing list so it can
-- be signed up again through the sidebar to test the new-entry email. Runs once; signing up again afterwards works.
DELETE FROM archive_subscribers WHERE email = 'tucker@obsidura.com';
