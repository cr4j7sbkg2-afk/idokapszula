-- Csak helyi teszthez: a Supabase "authenticated" szerepének és auth.uid() függvényének pótlása.
-- Supabase-ben NE futtasd, ott ezek gyárilag megvannak.
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant usage on schema public to authenticated, anon;
