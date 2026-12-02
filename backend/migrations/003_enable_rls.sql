-- OPTIONAL HARDENING - run only AFTER the backend uses the service-role key.
--
-- 1. Supabase dashboard -> Project Settings -> API -> copy the `service_role` key.
-- 2. Put it in backend/.env as SUPABASE_KEY (never ship it to a browser).
-- 3. Run this file.
--
-- With RLS enabled and no policies, the public `anon` key can no longer read or write
-- these tables (today it can read every row, including password hashes). The service-role
-- key bypasses RLS, so the API keeps working.

alter table users    enable row level security;
alter table reports  enable row level security;
alter table images   enable row level security;
alter table disputes enable row level security;
