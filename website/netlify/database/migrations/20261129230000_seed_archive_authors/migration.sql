-- Data migration: accounts for the archive's two authors (owner's request, 2026-11-29), so they can post on
-- archive.obsidura.com. lib/archive/authors.ts maps jarrett@ to Jarrett and ethan@ to Raphael.
-- No password is set: nobody can sign in as either until the person with the inbox chooses one through
-- "Forgot password?" (a code is emailed to the address). Accounts that already exist are left as they are.
INSERT INTO users (email, name, password_source, email_verified_at)
VALUES ('jarrett@obsidura.com', 'Jarrett', 'local', now()),
       ('ethan@obsidura.com', 'Raphael', 'local', now())
ON CONFLICT (email) DO NOTHING;
