-- Időkapszula 2026 – adatbázisséma és láthatósági szabályok (Supabase / Postgres)
-- Futtatás: Supabase Dashboard > SQL Editor, egyben. Újrafuttatható.
--
-- Két tábla van:
--   people – a résztvevők és a személyes belépőkódjuk (a kliens közvetlenül soha nem olvassa)
--   docs   – minden más adat kis JSON-dokumentumokban: (kind, owner, key) -> data
-- A láthatóságot a docs tábla sorszintű szabályai (RLS) kényszerítik ki, nem a kliens.

create table if not exists people (
  id text primary key,
  name text not null,
  ord int not null unique,
  is_host boolean not null default false,
  has_prefill boolean not null default true,   -- false: nincs előzetes kitöltése (pl. új belépő)
  is_guest boolean not null default false,     -- true: vendég, közös belépővel; sorsolásba és létszámba nem számít
  code text not null unique                    -- személyes belépőkód, a seed generálja
);

alter table people add column if not exists is_guest boolean not null default false;   -- meglévő adatbázis frissítéséhez

-- melyik böngésző (névtelen auth felhasználó) kinek a kódját váltotta be; egy embernek több eszköze is lehet
create table if not exists logins (
  uid uuid primary key,
  person text not null references people(id) on delete cascade,
  at timestamptz not null default now()
);

create table if not exists docs (
  kind text not null,
  owner text not null default '-',             -- személy azonosítója, vagy '-' a közös dokumentumoknál
  key text not null default 'main',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (kind, owner, key)
);

alter table people enable row level security;  -- nincs policy: csak a lenti függvényeken át érhető el
alter table logins enable row level security;
alter table docs enable row level security;

create or replace function touch_docs() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists docs_touch on docs;
create trigger docs_touch before update on docs for each row execute function touch_docs();

-- ---------- segédfüggvények (security definer: a szabályok ezekkel olvassák az állapotot) ----------
create or replace function me() returns text language sql stable security definer set search_path = public as
$$ select person from logins where uid = auth.uid() $$;

create or replace function is_host() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select is_host from people where id = me()), false) $$;

create or replace function has_prefill() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select has_prefill from people where id = me()), false) $$;

create or replace function st() returns jsonb language sql stable security definer set search_path = public as
$$ select coalesce((select data from docs where kind = 'state' and owner = '-' and key = 'main'), '{}'::jsonb) $$;

create or replace function phase() returns text language sql stable security definer set search_path = public as
$$ select coalesce(st()->>'phase', 'kitoltes') $$;

create or replace function seal_open(n int) returns boolean language sql stable security definer set search_path = public as
$$ select phase() = 'utana' or coalesce((st()->'seals'->(n - 1)->>'open')::boolean, false) $$;

-- a kitöltés lépése melyik pecsét alatt nyílik (az 5. lépés a 6., a 6. lépés az 5. pecsét)
create or replace function fill_seal(k text) returns int language sql immutable as
$$ select case k when '1' then 1 when '2' then 2 when '3' then 3 when '5' then 6 when '6' then 5 when '7' then 7 when 'n' then 5 else 99 end $$;   -- 'n': az új kolléga rövid lapja, a vízióval együtt nyílik

create or replace function can_fill() returns boolean language sql stable security definer set search_path = public as
$$ select has_prefill() and (phase() = 'kitoltes' or coalesce((st()->'reopen'->>me())::boolean, false)) $$;

-- új kolléga (nincs előzetes kitöltése, de nem vendég): rövid lapot tölt ki, lásd can_write
create or replace function can_mini() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select not has_prefill and not is_guest from people where id = me()), false)
      and (phase() = 'kitoltes' or coalesce((st()->'reopen'->>me())::boolean, false)) $$;

-- hányadik (0-tól) nem üres üzenet ez a címzett borítékjában, a feladók sorrendjében
create or replace function kudos_rank(p_from text, p_to text) returns int language sql stable security definer set search_path = public as
$$ select count(*)::int from docs d join people s on s.id = d.owner
   where d.kind = 'kudos' and d.key = p_to and btrim(coalesce(d.data->>'text', '')) <> ''
     and s.ord < (select ord from people where id = p_from) $$;

-- ---------- olvasási szabály ----------
create or replace function can_read(k text, o text, ky text) returns boolean language sql stable security definer set search_path = public as
$$ select me() is not null and case k
     when 'state'  then true
     when 'fill'   then o = me() or seal_open(fill_seal(ky))
     when 'kudos'  then o = me()
                     or (phase() = 'nap' and seal_open(4) and kudos_rank(o, ky) < coalesce((st()->'env'->>ky)::int, 0))
                     or (phase() = 'utana' and ky = me())
     when 'tip'    then o = me() or coalesce((st()->'guess'->'shown'->>ky)::boolean, false)
     when 'vote'   then o = me() or st()->>'vote' = 'closed' or phase() = 'utana'
     when 'claim'  then o = me() or coalesce((st()->>'marketShown')::boolean, false) or phase() = 'utana'
     when 'letter' then o = me()
     -- kívánság a fára: a zárásig mindenki csak a sajátját látja, a házigazda is; a felolvasáskor (vagy a nap után) mindenki
     when 'wish'   then o = me() or coalesce((st()->>'wishShown')::boolean, false) or phase() = 'utana'
     -- vendég üzenete a csapatnak: amíg a házigazda meg nem nyitja a borítékot, csak a szerzője látja
     when 'lead'   then o = me() or coalesce((st()->>'leadShown')::boolean, false) or phase() = 'utana'
     when 'mark'   then true
     when 'cvote'  then true
     when 'word'   then true
     when 'card'   then true
     when 'obj'    then true
     when 'fcard'  then true
     else false end $$;

-- ---------- írási szabály ----------
create or replace function can_write(k text, o text, ky text) returns boolean language sql stable security definer set search_path = public as
$$ select me() is not null and case k
     when 'state'  then is_host()
     when 'fill'   then o = me() and not seal_open(fill_seal(ky)) and (can_fill() or (can_mini() and ky in ('5', 'n')))
     when 'kudos'  then o = me() and can_fill() and not seal_open(4)
     when 'tip'    then o = me() and phase() = 'nap' and not coalesce((st()->'guess'->'shown'->>ky)::boolean, false)
     when 'vote'   then o = me() and has_prefill() and phase() = 'nap' and st()->>'vote' = 'vote'
     when 'claim'  then o = me() and phase() = 'nap'
     when 'mark'   then o = me() and phase() = 'nap'
     when 'cvote'  then o = me() and phase() = 'nap'
     when 'word'   then o = me() and phase() = 'nap'
     when 'letter' then o = me() and phase() = 'nap'
     -- nem kötelező extrák: bárki írhat kívánságot, vendég írhat üzenetet; a megnyitás után és a nap után már nem módosíthatók
     when 'wish'   then o = me() and ky = 'w' and phase() <> 'utana' and not coalesce((st()->>'wishShown')::boolean, false)
     when 'lead'   then o = me() and ky = 'm' and phase() <> 'utana' and not coalesce((st()->>'leadShown')::boolean, false)
                     and coalesce((select p.is_guest from people p where p.id = me()), false)
     when 'card'   then o = '-' and phase() = 'nap'
     when 'obj'    then o = '-' and phase() = 'nap'
     when 'fcard'  then o = '-' and phase() = 'nap'
     else false end $$;

-- a fő műhely kártyáinak szerzője mindig a beküldő személy, és utólag nem írható át (más nevében nem lehet kártyát írni)
create or replace function card_author() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'card' and me() is not null then
    if tg_op = 'INSERT' then new.data = jsonb_set(new.data, '{by}', to_jsonb(me()));
    else new.data = jsonb_set(new.data, '{by}', coalesce(old.data->'by', 'null'::jsonb)); end if;
  end if;
  return new;
end $$;
drop trigger if exists docs_card_author on docs;
create trigger docs_card_author before insert or update on docs for each row execute function card_author();

-- szavazat: személyenként összesen legfeljebb három, csak egész számokkal
create or replace function vote_ok(k text, d jsonb) returns boolean language sql immutable as
$$ select k <> 'vote' or (jsonb_typeof(coalesce(d->'v', '{}'::jsonb)) = 'object' and
     (select coalesce(sum(case when jsonb_typeof(value) = 'number' and (value::text) ~ '^[0-3]$' then (value::text)::int else 99 end), 0)
        from jsonb_each(case when jsonb_typeof(d->'v') = 'object' then d->'v' else '{}'::jsonb end)) <= 3) $$;

drop policy if exists docs_read on docs;
drop policy if exists docs_ins on docs;
drop policy if exists docs_upd on docs;
drop policy if exists docs_del on docs;
create policy docs_read on docs for select to authenticated using (can_read(kind, owner, key));
-- formai korlát minden írásra: szabályos kulcs és legfeljebb ~100 kB egy dokumentum (a tartalom alakját a kliens tisztítja, lásd app.js cleanDocs)
create or replace function doc_ok(ky text, d jsonb) returns boolean language sql immutable as
$$ select ky ~ '^[A-Za-z0-9_-]{1,40}$' and octet_length(d::text) <= 100000 $$;
create policy docs_ins on docs for insert to authenticated with check (can_write(kind, owner, key) and doc_ok(key, data) and vote_ok(kind, data));
-- a lepecsételt levél többé nem írható
create policy docs_upd on docs for update to authenticated
  using (can_write(kind, owner, key) and not (kind = 'letter' and coalesce((data->>'sealed')::boolean, false)))
  with check (can_write(kind, owner, key) and doc_ok(key, data) and vote_ok(kind, data));
create policy docs_del on docs for delete to authenticated
  using (can_write(kind, owner, key) and kind in ('card', 'obj', 'tip', 'kudos'));

grant select, insert, update, delete on docs to authenticated;
revoke all on people, logins from anon, authenticated;

-- ---------- a kliens által hívott függvények ----------
-- belépőkód beváltása: a bejelentkezett (névtelen) auth felhasználót a személyhez köti
create or replace function claim(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r people;
begin
  if auth.uid() is null then raise exception 'Nincs bejelentkezve'; end if;
  select * into r from people where code = p_code;
  if not found then return null; end if;
  insert into logins (uid, person) values (auth.uid(), r.id) on conflict (uid) do update set person = excluded.person, at = now();
  return jsonb_build_object('id', r.id, 'name', r.name, 'is_host', r.is_host, 'has_prefill', r.has_prefill, 'is_guest', r.is_guest);
end $$;

-- kilépés az adott eszközön: megszűnik az eszköz (névtelen auth felhasználó) és a személy kapcsolata
create or replace function leave() returns void language sql security definer set search_path = public as
$$ delete from logins where uid = auth.uid() $$;

create or replace function whoami() returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('id', id, 'name', name, 'is_host', is_host, 'has_prefill', has_prefill, 'is_guest', is_guest) from people where id = me() $$;

-- névsor kódok nélkül
create or replace function roster() returns jsonb language sql stable security definer set search_path = public as
$$ select case when me() is null then null else
     (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'is_host', is_host, 'has_prefill', has_prefill, 'is_guest', is_guest) order by ord) from people) end $$;

-- darabszámok tartalom nélkül: ki hol tart, hány köszönet vár, hányan szavaztak stb.
create or replace function summary() returns jsonb language sql stable security definer set search_path = public as
$$ select case when me() is null then null else jsonb_build_object(
     'done', (select coalesce(jsonb_object_agg(p.id,
                (select count(*) from docs d where d.kind = 'fill' and d.owner = p.id and (d.data->>'done')::boolean)
              + case when (select count(*) from docs d where d.kind = 'kudos' and d.owner = p.id and btrim(coalesce(d.data->>'text', '')) <> '')
                          >= (select count(*) from people where has_prefill) - 1 and p.has_prefill then 1 else 0 end), '{}'::jsonb)
              from people p where not p.is_guest),
     -- ki kinek írt köszönetet: a nap előtt csak a házigazda látja (a többieknek ez is árulkodó lenne)
     'korder', case when not (is_host() or phase() in ('nap', 'utana')) then '{}'::jsonb else (select coalesce(jsonb_object_agg(p.id,
                (select coalesce(jsonb_agg(d.owner order by s.ord), '[]'::jsonb) from docs d join people s on s.id = d.owner
                  where d.kind = 'kudos' and d.key = p.id and btrim(coalesce(d.data->>'text', '')) <> '')), '{}'::jsonb)
              from people p where not p.is_guest) end,   -- az új kolléga is kap borítékot (üdvözlések)
     'voted', (select count(*) from docs d where d.kind = 'vote'
                and (select coalesce(sum(value::int), 0) from jsonb_each_text(coalesce(d.data->'v', '{}'::jsonb))) >= 3),
     'ready', (select count(*) from docs d join people p on p.id = d.owner where d.kind = 'claim'
                and d.data->>'pair' is not null and d.data->>'fan' is not null
                and not p.is_guest and (d.data->>'lead' is not null or p.is_host or not p.has_prefill)),
     'letters', (select count(*) from docs d join people p on p.id = d.owner where d.kind = 'letter' and not p.is_guest and coalesce((d.data->>'sealed')::boolean, false)),
     'tips', (select coalesce(jsonb_object_agg(key, n), '{}'::jsonb) from (select key, count(*) n from docs where kind = 'tip' group by key) t),
     -- hány kívánság lóg a fán (tartalom nélkül, mindenkinek); hány vendégüzenet vár borítékban (csak a házigazdának, hogy tudja, van-e mit megnyitni)
     'wishes', (select count(*) from docs d where d.kind = 'wish' and btrim(coalesce(d.data->>'text', '')) <> ''),
     'leads', case when is_host() then (select count(*) from docs d where d.kind = 'lead' and btrim(coalesce(d.data->>'text', '')) <> '') else null end,
     -- hány eszközről lépett be egy-egy ember: csak a házigazda látja (kiszivárgott link észrevételéhez)
     'devices', case when is_host() then (select coalesce(jsonb_object_agg(person, n), '{}'::jsonb) from (select person, count(*) n from logins group by person) l) else null end
   ) end $$;

-- A kliens csak ezt a néhány függvényt hívhatja. A belső segédfüggvények (st, phase, seal_open, kudos_rank, me stb.)
-- security definer módon futnak, ezért közvetlenül NEM hívhatók: különben bárki, aki névtelenül bejelentkezik
-- (belépőkód nélkül is), kiolvashatná velük a közös állapotot vagy azt, hogy ki kinek írt köszönetet.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function claim(text), leave(), whoami(), roster(), summary(),
  can_read(text, text, text), can_write(text, text, text), doc_ok(text, jsonb), vote_ok(text, jsonb) to authenticated;

-- élő frissítés: a docs tábla változásait a kliensek megkapják (az olvasási szabály itt is érvényes)
do $$ begin
  alter publication supabase_realtime add table docs;
exception when others then null; end $$;
