-- Időkapszula 2026 – kezdőadatok. A schema.sql után futtasd, egyszer.
-- A belépőkódokat az adatbázis generálja, így nem kerülnek be a repóba.
insert into people (id, name, ord, is_host, has_prefill, is_guest, code) values
  ('stefanie', 'Stefanie', 0, true,  true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('balazs',   'Balázs',   1, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('boti',     'Boti',     2, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('csani',    'Csani',    3, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('judit',    'Judit',    4, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('krisz',    'Krisz',    5, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('matyi',    'Matyi',    6, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('norbi',    'Norbi',    7, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('petra',    'Petra',    8, false, true, false,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('beni',     'Beni',     9, false, false, false, substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  -- vendégek: mindent látnak és mindenben részt vehetnek, ami nem az előzetes kitöltésre épül; sorsolásba és létszámba nem számítanak
  ('vendeg',   'Vendég',  10, false, false, true,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),   -- közös tartalék belépő alkalmi vendégnek
  ('zoli',     'Zoli',    11, false, false, true,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  ('peti',     'Peti',    12, false, false, true,  substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))
on conflict (id) do nothing;

insert into docs (kind, owner, key, data) values ('state', '-', 'main', jsonb_build_object(
  'phase', 'kitoltes', 'block', 0, 'vote', 'merge', 'marketShown', false, 'three', '',
  'seals', (select jsonb_agg(jsonb_build_object('open', false, 'at', null)) from generate_series(1, 7)),
  'reopen', '{}'::jsonb, 'env', '{}'::jsonb, 'envSel', null, 'guess', '{"i":0,"shown":{}}'::jsonb,
  'merged', '{}'::jsonb, 'hi', '{}'::jsonb, 'wishFocus', '{}'::jsonb,
  'sheet', '{"req":[],"com":[],"dec":[],"first90":"","owners":""}'::jsonb,
  'parking', '[]'::jsonb, 'todo', '[]'::jsonb, 'timer', null, 'cer', null, 'view', 'kezdolap'))
on conflict do nothing;

-- a fő műhely három asztalának kiinduló hipotézisei (vitaalap)
insert into docs (kind, owner, key, data)
select 'card', '-', t || i, jsonb_build_object('t', t, 'text', txt, 'by', null, 'star', false)
from (values
  ('A', 0, 'Dedikált, védett környezet, ahol az IO önállóan épít és futtat MVP-t'),
  ('A', 1, 'Jóváhagyott AI-eszközök a céges munkaállomáson'),
  ('A', 2, 'Belső hely, ahol a kollégák elérik a kész MVP-ket'),
  ('A', 3, 'Nevesített IT-kapcsolattartó és vállalt átfutási idő a jegyeinkre'),
  ('B', 0, 'Az IO viszi: probléma, prototípus, korlátozott pilot, bizonyíték'),
  ('B', 1, 'Az INI viszi: éles rendszer, integráció, üzemeltetés, skálázás'),
  ('B', 2, 'Átadási kapu előre rögzített feltételekkel'),
  ('B', 3, 'Az IO nem ír éles rendszerbe, és nem üzemeltet tartósan'),
  ('C', 0, 'Zónaszabályzat: ki, mit, meddig futtathat'),
  ('C', 1, 'Mátrix: melyik adatosztály melyik eszközbe mehet, milyen formában'),
  ('C', 2, 'MVP-nyilvántartás gazdával, adatkörrel és lejárati dátummal'),
  ('C', 3, 'Naplózás, incidensrend, leállítási jog a BI-nál')
) as v(t, i, txt)
on conflict do nothing;

-- A belépőlinkek listája (a <OLDAL> helyére a GitHub Pages címe kerül):
--   select name, '<OLDAL>/#join=' || code as link from people order by ord;
