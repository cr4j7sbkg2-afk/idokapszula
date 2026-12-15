-- Láthatósági szabályok tesztje. Bármely üres Postgres-adatbázison futtatható:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/local_auth_stub.sql -f supabase/schema.sql -f supabase/seed.sql -f tests/rls_test.sql
-- Minden ellenőrzés kivételt dob, ha nem teljesül; a végén "MINDEN TESZT SIKERES" jelenik meg.
\set ON_ERROR_STOP 1

-- személyek auth-azonosítóhoz kötése (élesben a claim() teszi)
insert into logins (uid, person) select ('00000000-0000-0000-0000-' || lpad(ord::text, 12, '0'))::uuid, id from people;

create or replace function t_as(p text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('request.jwt.claim.sub', (select uid::text from logins where person = p limit 1), true);
end $$;
create or replace function t_eq(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'HIBA: % – kapott: %, várt: %', label, got, want; end if;
  raise notice 'ok: %', label;
end $$;
create or replace function t_fails(label text, q text) returns void language plpgsql as $$
declare n bigint;
begin
  begin
    execute q; get diagnostics n = row_count;
  exception when insufficient_privilege or check_violation then raise notice 'ok: % (elutasítva)', label; return;
  end;
  if n = 0 then raise notice 'ok: % (0 sor érintett)', label; return; end if;
  raise exception 'HIBA: % – a művelet átment, pedig tilos', label;
end $$;
grant execute on function t_as(text), t_eq(text, bigint, bigint), t_fails(text, text) to authenticated;

-- ===== 0. Belépőkód nélküli (csak névtelenül bejelentkezett) hívó semmit nem ér el =====
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select t_eq('kód nélküli hívó nem lát egy sort sem', (select count(*) from docs), 0);
select t_eq('kód nélküli hívó nem kap névsort', (select count(*) from (select roster() r) x where r is not null), 0);
select t_eq('kód nélküli hívó nem kap összesítőt', (select count(*) from (select summary() r) x where r is not null), 0);
select t_fails('a közös állapot segédfüggvénye közvetlenül nem hívható', 'select st()');
select t_fails('a fázis segédfüggvénye közvetlenül nem hívható', 'select phase()');
select t_fails('a köszönet-sorrend segédfüggvénye közvetlenül nem hívható', $q$select kudos_rank('balazs', 'stefanie')$q$);
select t_fails('a személyazonosító segédfüggvény közvetlenül nem hívható', 'select me()');
select t_fails('a névsor táblája közvetlenül nem olvasható', 'select code from people');
select t_fails('kód nélküli hívó nem írhat', $q$insert into docs (kind, owner, key, data) values ('card', '-', 'x1', '{}')$q$);
commit;

-- ===== 1. Kitöltés fázis: mindenki csak a sajátját látja és írja =====
begin;
set local role authenticated;
select t_as('balazs');
insert into docs (kind, owner, key, data) values ('fill', 'balazs', '1', '{"done":true,"entries":[{"id":"e1","text":"InnoPUB"}]}');
insert into docs (kind, owner, key, data) values ('fill', 'balazs', '2', '{"done":true,"favs":{"e1":"mert"}}');
insert into docs (kind, owner, key, data) values ('kudos', 'balazs', 'stefanie', '{"text":"Köszönöm B"}');
insert into docs (kind, owner, key, data) values ('kudos', 'balazs', 'boti', '{"text":"Köszi Boti"}');
insert into docs (kind, owner, key, data) values ('fill', 'balazs', '3', '{"done":false}') on conflict (kind, owner, key) do update set data = excluded.data;
insert into docs (kind, owner, key, data) values ('fill', 'balazs', '3', '{"done":true,"text":"Siker"}') on conflict (kind, owner, key) do update set data = excluded.data;
select t_eq('upsert (ahogy a kliens ment) működik a saját soron', (select count(*) from docs where kind = 'fill' and owner = 'balazs' and key = '3' and (data->>'done')::boolean), 1);
select t_fails('más nevében nem írhat kitöltést', $q$insert into docs (kind, owner, key, data) values ('fill', 'boti', '1', '{}')$q$);
select t_fails('résztvevő nem írhat állapotot', $q$update docs set data = data || '{"phase":"utana"}' where kind = 'state'$q$);
select t_fails('kitöltés fázisban nincs napi adat (zseton)', $q$insert into docs (kind, owner, key, data) values ('claim', 'balazs', 'main', '{}')$q$);
select t_as('csani');
insert into docs (kind, owner, key, data) values ('kudos', 'csani', 'stefanie', '{"text":"Köszönöm C"}');
insert into docs (kind, owner, key, data) values ('fill', 'csani', '1', '{"done":true,"entries":[]}');
select t_eq('Csani nem látja Balázs kitöltését', (select count(*) from docs where kind = 'fill' and owner = 'balazs'), 0);
select t_eq('Csani nem látja Balázs köszönetét', (select count(*) from docs where kind = 'kudos' and owner = 'balazs'), 0);
select t_as('stefanie');
select t_eq('a házigazda sem látja mások kitöltését', (select count(*) from docs where kind = 'fill'), 0);
select t_eq('a házigazda sem látja a neki írt köszönetet', (select count(*) from docs where kind = 'kudos'), 0);
select t_eq('összesítő: Balázs 3 kész lépés', (summary()->'done'->>'balazs')::bigint, 3);
select t_eq('összesítő: Stefanie 2 köszönetet kap', jsonb_array_length(summary()->'korder'->'stefanie')::bigint, 2);
select t_as('csani');
select t_eq('a nap előtt a résztvevő nem látja, ki kinek írt köszönetet', (select count(*) from jsonb_object_keys(summary()->'korder')), 0);
select t_fails('szabálytalan kulcsú sor nem írható', $q$insert into docs (kind, owner, key, data) values ('fill', 'csani', '1" onmouseover="x', '{}')$q$);
select t_fails('túl nagy dokumentum nem írható', $q$update docs set data = jsonb_build_object('done', true, 'entries', '[]'::jsonb, 'x', repeat('a', 120000)) where kind = 'fill' and owner = 'csani' and key = '1'$q$);
-- az új kolléga rövid lapja: csak az öt téma ('5') és a két válasz ('n') írható
select t_as('beni');
select t_fails('az új kolléga a teljes kitöltést nem írhatja', $q$insert into docs (kind, owner, key, data) values ('fill', 'beni', '1', '{}')$q$);
select t_fails('az új kolléga köszönetet nem ír', $q$insert into docs (kind, owner, key, data) values ('kudos', 'beni', 'csani', '{"text":"x"}')$q$);
insert into docs (kind, owner, key, data) values ('fill', 'beni', '5', '{"done":true,"wishes":[]}');
insert into docs (kind, owner, key, data) values ('fill', 'beni', 'n', '{"done":true,"grow":"a","expect":"b"}');
select t_eq('az új kolléga rövid lapja menthető', (select count(*) from docs where kind = 'fill' and owner = 'beni'), 2);
select t_as('vendeg');
select t_fails('a vendég semmilyen kitöltést nem írhat', $q$insert into docs (kind, owner, key, data) values ('fill', 'vendeg', 'n', '{}')$q$);
select t_as('csani');
insert into docs (kind, owner, key, data) values ('kudos', 'csani', 'beni', '{"text":"Isten hozott"}');
select t_eq('az új kolléga lapját a napig más nem látja', (select count(*) from docs where kind = 'fill' and owner = 'beni'), 0);
select t_as('beni');
select t_eq('a neki írt üdvözlést a napig ő sem látja', (select count(*) from docs where kind = 'kudos'), 0);
select t_as('stefanie');
select t_eq('összesítő: az új kolléga két kész lépése', (summary()->'done'->>'beni')::bigint, 2);
select t_eq('összesítő: az új kolléga is kap borítékot', jsonb_array_length(summary()->'korder'->'beni')::bigint, 1);
select t_eq('összesítő: a vendég nem szerepel', (select count(*) from jsonb_object_keys(summary()->'done') k where k = 'vendeg'), 0);
reset role;
select t_fails('be nem lépett felhasználó semmit nem lát', $q$do $d$ begin set local role authenticated; perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true); if (select count(*) from docs) > 0 then raise exception 'lát'; end if; reset role; end $d$; select 1 where false$q$);
commit;

-- ===== 2. Lezárva: senki nem ír kitöltést; újranyitással igen =====
begin;
set local role authenticated;
select t_as('stefanie');
update docs set data = data || '{"phase":"lezarva"}' where kind = 'state';
select t_as('balazs');
select t_fails('lezárás után nem módosítható a kitöltés', $q$update docs set data = '{"done":false}' where kind = 'fill' and owner = 'balazs' and key = '1'$q$);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{reopen}', '{"balazs":true}') where kind = 'state';
select t_as('balazs');
update docs set data = data || '{"x":1}' where kind = 'fill' and owner = 'balazs' and key = '1';
select t_eq('újranyitás után a saját kitöltés módosítható', (select count(*) from docs where kind = 'fill' and owner = 'balazs' and data ? 'x'), 1);
commit;

-- ===== 3. A nap: pecsétenként nyílik =====
begin;
set local role authenticated;
select t_as('stefanie');
update docs set data = data || '{"phase":"nap"}' where kind = 'state';
select t_as('csani');
select t_eq('a nap elején még semmi nem látszik', (select count(*) from docs where kind = 'fill' and owner = 'balazs'), 0);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{seals,0,open}', 'true') where kind = 'state';
select t_as('csani');
select t_eq('1. pecsét után látszik az 1. lépés', (select count(*) from docs where kind = 'fill' and owner = 'balazs' and key = '1'), 1);
select t_eq('de a 2. lépés még nem', (select count(*) from docs where kind = 'fill' and owner = 'balazs' and key = '2'), 0);
select t_as('balazs');
select t_fails('feltört pecsét lépése újranyitva sem írható', $q$update docs set data = '{}' where kind = 'fill' and owner = 'balazs' and key = '1'$q$);

-- az új kolléga lapja: a két válasz az 5., az öt téma a 6. pecséttel nyílik
select t_as('csani');
select t_eq('az 1. pecsét az új kolléga lapját nem nyitja', (select count(*) from docs where kind = 'fill' and owner = 'beni'), 0);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{seals,4,open}', 'true') where kind = 'state';
select t_as('csani');
select t_eq('5. pecsét után látszik az új kolléga két válasza', (select count(*) from docs where kind = 'fill' and owner = 'beni' and key = 'n'), 1);
select t_eq('de az öt témája még nem', (select count(*) from docs where kind = 'fill' and owner = 'beni' and key = '5'), 0);
select t_as('beni');
select t_fails('megnyílt lap már nem írható', $q$update docs set data = '{}' where kind = 'fill' and owner = 'beni' and key = 'n'$q$);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{seals,4,open}', 'false') where kind = 'state';

-- köszönetek: borítékonként, üzenetenként
select t_as('stefanie');
update docs set data = jsonb_set(data, '{seals,3,open}', 'true') where kind = 'state';
select t_as('judit');
select t_eq('4. pecsét után, léptetés előtt nincs látható köszönet', (select count(*) from docs where kind = 'kudos'), 0);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{env}', '{"stefanie":1}') where kind = 'state';
select t_as('judit');
select t_eq('egy léptetés után egy üzenet látszik', (select count(*) from docs where kind = 'kudos' and key = 'stefanie'), 1);
select t_eq('az első a feladók sorrendjében (Balázs)', (select count(*) from docs where kind = 'kudos' and key = 'stefanie' and owner = 'balazs'), 1);
select t_eq('más borítékja zárva marad', (select count(*) from docs where kind = 'kudos' and key = 'boti'), 0);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{env}', '{"stefanie":2}') where kind = 'state';
select t_as('judit');
select t_eq('két léptetés után két üzenet', (select count(*) from docs where kind = 'kudos' and key = 'stefanie'), 2);

-- tippek: a leleplezésig rejtve
select t_as('judit');
insert into docs (kind, owner, key, data) values ('tip', 'judit', 'e1', '{"g":"balazs"}');
select t_as('csani');
select t_eq('más tippje a leleplezésig nem látszik', (select count(*) from docs where kind = 'tip'), 0);
select t_eq('a tippek száma látszik az összesítőben', (summary()->'tips'->>'e1')::bigint, 1);
select t_as('stefanie');
update docs set data = jsonb_set(data, '{guess,shown}', '{"e1":true}') where kind = 'state';
select t_as('csani');
select t_eq('leleplezés után látszik a tipp', (select count(*) from docs where kind = 'tip'), 1);
select t_fails('leleplezés után már nem lehet tippelni', $q$insert into docs (kind, owner, key, data) values ('tip', 'csani', 'e1', '{"g":"boti"}')$q$);

-- szavazás: csak a szavazási szakaszban, rejtve a lezárásig
select t_as('judit');
select t_fails('összevonási szakaszban nem lehet szavazni', $q$insert into docs (kind, owner, key, data) values ('vote', 'judit', 'main', '{"v":{"s_balazs":3}}')$q$);
select t_as('stefanie');
update docs set data = data || '{"vote":"vote"}' where kind = 'state';
select t_as('judit');
insert into docs (kind, owner, key, data) values ('vote', 'judit', 'main', '{"v":{"s_balazs":2,"s_csani":1}}');
select t_as('beni');
select t_fails('előzetes kitöltés nélküli személy nem szavaz', $q$insert into docs (kind, owner, key, data) values ('vote', 'beni', 'main', '{"v":{}}')$q$);
select t_as('csani');
select t_eq('más szavazata a lezárásig rejtve', (select count(*) from docs where kind = 'vote'), 0);
select t_eq('de látszik, hányan szavaztak', (summary()->>'voted')::bigint, 1);
select t_as('stefanie');
update docs set data = data || '{"vote":"closed"}' where kind = 'state';
select t_as('csani');
select t_eq('lezárás után látszanak a szavazatok', (select count(*) from docs where kind = 'vote'), 1);
select t_fails('lezárás után nem lehet szavazni', $q$insert into docs (kind, owner, key, data) values ('vote', 'csani', 'main', '{"v":{}}')$q$);

-- zsetonok: a felfedésig rejtve
select t_as('judit');
insert into docs (kind, owner, key, data) values ('claim', 'judit', 'main', '{"lead":0,"pair":1,"fan":2}');
select t_as('beni');
insert into docs (kind, owner, key, data) values ('claim', 'beni', 'main', '{"lead":null,"pair":1,"fan":2}');
select t_as('vendeg');
insert into docs (kind, owner, key, data) values ('claim', 'vendeg', 'main', '{"lead":null,"pair":0,"fan":3}');
select t_eq('a vendég a megnyitott tartalmat ugyanúgy olvassa', (select count(*) from docs where kind = 'fill' and owner <> 'vendeg'), (select count(*) from docs where kind = 'fill' and can_read(kind, owner, key)));
select t_fails('a vendég nem szavaz a közös sikerről', $q$insert into docs (kind, owner, key, data) values ('vote', 'vendeg', 'main', '{"v":{}}')$q$);
select t_as('csani');
select t_eq('más zsetonja a felfedésig rejtve', (select count(*) from docs where kind = 'claim'), 0);
select t_eq('de látszik, hányan tették le (a vendég nem számít bele)', (summary()->>'ready')::bigint, 2);
select t_as('stefanie');
update docs set data = data || '{"marketShown":true}' where kind = 'state';
select t_as('csani');
select t_eq('felfedés után látszanak a zsetonok', (select count(*) from docs where kind = 'claim'), 3);

-- levelek: csak a szerző; lepecsételés után ő sem írhatja
select t_as('judit');
insert into docs (kind, owner, key, data) values ('letter', 'judit', 'main', '{"text":"Kedves én","sealed":false}');
update docs set data = '{"text":"Kedves én, javítva","sealed":true}' where kind = 'letter' and owner = 'judit';
select t_fails('lepecsételt levél nem módosítható', $q$update docs set data = '{"text":"átírva","sealed":false}' where kind = 'letter' and owner = 'judit'$q$);
select t_as('stefanie');
select t_eq('a házigazda sem látja más levelét', (select count(*) from docs where kind = 'letter'), 0);
select t_eq('de a lepecsételt levelek száma látszik', (summary()->>'letters')::bigint, 1);

-- közös napi adatok
select t_as('csani');
insert into docs (kind, owner, key, data) values ('card', '-', 'Ax1', '{"t":"A","text":"Új kártya","by":"csani","star":false}');
select t_as('beni');
update docs set data = data || '{"star":true}' where kind = 'card' and key = 'Ax1';
select t_eq('a kártyát bárki megjelölheti', (select count(*) from docs where kind = 'card' and (data->>'star')::boolean), 1);
commit;

-- ===== 4. Utána: minden nyitva, a köszönet csak a címzetté és a feladóé =====
begin;
set local role authenticated;
select t_as('stefanie');
update docs set data = data || '{"phase":"utana"}' where kind = 'state';
select t_eq('a címzett minden neki írt köszönetet lát', (select count(*) from docs where kind = 'kudos' and key = 'stefanie'), 2);
select t_as('judit');
select t_eq('más nem látja a köszöneteket', (select count(*) from docs where kind = 'kudos'), 0);
select t_as('beni');
select t_eq('az új kolléga a nap után megkapja a neki írt üdvözlést', (select count(*) from docs where kind = 'kudos' and key = 'beni'), 1);
select t_as('judit');
select t_eq('a kitöltések mind láthatók', (select count(*) from docs where kind = 'fill' and owner = 'balazs'), 3);
select t_eq('más levele továbbra sem látszik', (select count(*) from docs where kind = 'letter' and owner <> 'judit'), 0);
select t_fails('a nap után nincs több írás', $q$insert into docs (kind, owner, key, data) values ('card', '-', 'Ax2', '{}')$q$);
commit;

-- ===== 5. Belépőkód =====
begin;
delete from logins where person = 'beni';
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select t_eq('rossz kód nem léptet be', (case when claim('nincs-ilyen') is null then 0 else 1 end)::bigint, 0);
reset role;
select set_config('t.code', (select code from people where id = 'beni'), true);
set local role authenticated;
select t_eq('jó kód belépteti', (case when claim(current_setting('t.code'))->>'id' = 'beni' then 1 else 0 end)::bigint, 1);
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select t_eq('második eszköz ugyanazzal a kóddal', (case when claim(current_setting('t.code'))->>'id' = 'beni' then 1 else 0 end)::bigint, 1);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select t_eq('az első eszköz is belépve marad', (case when whoami()->>'id' = 'beni' then 1 else 0 end)::bigint, 1);
select t_eq('a névsor kódok nélkül 13 fő (10 + Zoli, Peti és a közös tartalék vendég)', jsonb_array_length(roster())::bigint, 13);
select t_eq('a névsorban három vendég van megjelölve', (select count(*) from jsonb_array_elements(roster()) e where (e->>'is_guest')::boolean), 3);
select t_fails('a people tábla közvetlenül nem olvasható', $q$select code from people$q$);
commit;

-- kártya szerzője nem hamisítható, szavazatból legfeljebb három adható, eszközszámot csak a házigazda lát
begin;
update docs set data = jsonb_set(data, '{phase}', '"nap"') || '{"vote":"vote"}'::jsonb where kind = 'state';
set local role authenticated;
select t_as('csani');
insert into docs (kind, owner, key, data) values ('card', '-', 'Azz1', '{"t":"A","text":"Csani kártyája","by":"balazs","star":false,"ts":1}');
select t_eq('új kártya szerzője a beküldő, akármit küld a kliens', (select count(*) from docs where kind = 'card' and key = 'Azz1' and data->>'by' = 'csani'), 1);
select t_as('judit');
update docs set data = '{"t":"A","text":"átírva","by":"judit","star":false,"ts":1}' where kind = 'card' and key = 'Azz1';
select t_eq('a kártya szerzője utólag sem írható át', (select count(*) from docs where kind = 'card' and key = 'Azz1' and data->>'by' = 'csani' and data->>'text' = 'átírva'), 1);
select t_fails('háromnál több szavazat nem adható le', $q$insert into docs (kind, owner, key, data) values ('vote', 'judit', 'main', '{"v":{"s_csani":3,"s_petra":1}}') on conflict (kind, owner, key) do update set data = excluded.data$q$);
select t_fails('nem egész szavazat nem adható le', $q$insert into docs (kind, owner, key, data) values ('vote', 'judit', 'main', '{"v":{"s_csani":"3"}}') on conflict (kind, owner, key) do update set data = excluded.data$q$);
insert into docs (kind, owner, key, data) values ('vote', 'judit', 'main', '{"v":{"s_csani":2,"s_petra":1}}') on conflict (kind, owner, key) do update set data = excluded.data;
select t_eq('három szavazat leadható', (select count(*) from docs where kind = 'vote' and owner = 'judit' and data->'v'->>'s_csani' = '2'), 1);
select t_eq('eszközszámot a résztvevő nem kap', (select count(*) from (select summary()->'devices' d) x where jsonb_typeof(d) = 'object'), 0);
select t_as('stefanie');
select t_eq('eszközszámot a házigazda lát', (select count(*) from jsonb_object_keys(summary()->'devices')), 13);
commit;

-- ===== Nem kötelező extrák: kívánság a fára (bárki), üzenet a csapatnak (vendég) =====
create or replace function t_state(patch jsonb) returns void language sql security definer set search_path = public as
$$ insert into docs (kind, owner, key, data) values ('state', '-', 'main', patch)
   on conflict (kind, owner, key) do update set data = docs.data || excluded.data $$;
grant execute on function t_state(jsonb) to authenticated;
begin;
set local role authenticated;
select t_state('{"phase":"kitoltes","wishShown":false,"leadShown":false}');
select t_as('csani');
insert into docs (kind, owner, key, data) values ('wish', 'csani', 'w', '{"text":"Legyen több közös ebéd."}');
select t_eq('kívánság: a sajátját bárki megírhatja a kitöltés alatt', (select count(*) from docs where kind = 'wish'), 1);
select t_fails('kívánság: más nevében nem írható', $q$insert into docs (kind, owner, key, data) values ('wish', 'balazs', 'w', '{"text":"x"}')$q$);
select t_fails('kívánság: csak az egy kijelölt kulcsra írható', $q$insert into docs (kind, owner, key, data) values ('wish', 'csani', 'masik', '{"text":"x"}')$q$);
select t_fails('vendégüzenet: nem vendég nem írhat', $q$insert into docs (kind, owner, key, data) values ('lead', 'csani', 'm', '{"text":"x"}')$q$);
select t_eq('vendégüzenet: a nem vendég összesítője nem árulja el, van-e', (select count(*) from (select summary()->'leads' v) x where jsonb_typeof(v) = 'number'), 0);
select t_as('zoli');
insert into docs (kind, owner, key, data) values ('wish', 'zoli', 'w', '{"text":"Bátor évet kívánok."}');
insert into docs (kind, owner, key, data) values ('lead', 'zoli', 'm', '{"text":"Köszönöm az idei munkátokat."}');
select t_eq('vendég: kívánságot és üzenetet is írhat, a sajátját látja', (select count(*) from docs where kind in ('wish', 'lead')), 2);
select t_fails('vendég: a kitöltés ettől még nem írható', $q$insert into docs (kind, owner, key, data) values ('fill', 'zoli', '1', '{}')$q$);
select t_as('peti');
select t_eq('a másik vendég nem látja a társa üzenetét és kívánságát', (select count(*) from docs where kind in ('wish', 'lead')), 0);
select t_as('stefanie');
select t_eq('megnyitás előtt a házigazda sem lát kívánságot és vendégüzenetet', (select count(*) from docs where kind in ('wish', 'lead')), 0);
select t_eq('összesítő: a kívánságok száma mindenkinek látszik', (summary()->>'wishes')::bigint, 2);
select t_eq('összesítő: a házigazda látja, hány vendégüzenet vár', (summary()->>'leads')::bigint, 1);
select t_as('balazs');
select t_eq('összesítő: a kívánságok száma a kollégának is látszik', (summary()->>'wishes')::bigint, 2);
-- a napon a házigazda megnyitja a vendégek borítékját
select t_state('{"phase":"nap","leadShown":true}');
select t_eq('megnyitás után a vendégüzenetet mindenki látja', (select count(*) from docs where kind = 'lead'), 1);
select t_eq('a kívánságok ettől még rejtve maradnak', (select count(*) from docs where kind = 'wish'), 0);
select t_as('zoli');
select t_fails('megnyitás után a vendégüzenet nem módosítható', $q$update docs set data = '{"text":"más"}' where kind = 'lead' and owner = 'zoli'$q$);
update docs set data = '{"text":"Bátor és vidám évet kívánok."}' where kind = 'wish' and owner = 'zoli';
select t_eq('a kívánság a felolvasásig átírható', (select count(*) from docs where kind = 'wish' and data->>'text' like '%vidám%'), 1);
-- a zárásnál a házigazda megnyitja a kívánságokat
select t_state('{"wishShown":true}');
select t_as('csani');
select t_eq('felolvasáskor mindenki lát minden kívánságot', (select count(*) from docs where kind = 'wish'), 2);
select t_fails('felolvasás után a kívánság nem módosítható', $q$update docs set data = '{"text":"más"}' where kind = 'wish' and owner = 'csani'$q$);
select t_fails('kívánság és vendégüzenet nem törölhető', $q$delete from docs where kind in ('wish', 'lead')$q$);
-- a nap után jelzők nélkül is olvasható, de nem írható
select t_state('{"phase":"utana","wishShown":false,"leadShown":false}');
select t_eq('a nap után a kívánságok és a vendégüzenet olvashatók', (select count(*) from docs where kind in ('wish', 'lead')), 3);
select t_fails('a nap után új kívánság nem írható', $q$insert into docs (kind, owner, key, data) values ('wish', 'balazs', 'w', '{"text":"késő"}')$q$);
select t_eq('a régi sorok érintetlenek: a kitöltések megvannak', (select (count(*) > 0)::int from docs where kind = 'fill'), 1);
commit;

-- kilépés: az eszköz elveszti a hozzáférést
begin;
set local role authenticated;
select t_as('csani');
select t_eq('kilépés előtt az eszköz lát sorokat', (select (count(*) > 0)::int from docs), 1);
select leave();
select t_eq('kilépés után az eszköz nem lát semmit', (select count(*) from docs), 0);
commit;

\echo MINDEN TESZT SIKERES
