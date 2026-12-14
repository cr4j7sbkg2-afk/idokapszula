# Időkapszula 2026 – útmutató Claude Code-nak

Statikus webapp (GitHub Pages) Supabase-adatbázissal. Build lépés nincs. A felület nyelve magyar, tegező.

## Feladatod, ha ezt a csomagot most kaptad meg

1. Futtasd a két tesztet (README, „Fejlesztőknek”). Mindkettőnek hiba nélkül kell lefutnia.
2. Segíts a tulajdonosnak az élesítésben a README „Élesítés” lépései szerint: Supabase-projekt, `config.js`, GitHub-repó, Pages.
3. Élesítés után menjetek végig a `docs/FOPROBA.md` listáján. A Supabase-kapcsolat valódi projekten még nem futott: ami ott hibázik, azt javítsd, és a javítást fedd le teszttel.

## Amit ne ronts el

- **A láthatóságot az adatbázis dönti el.** A `supabase/schema.sql` `can_read` és `can_write` függvénye a forrás; a `backend.js` `makeRules` függvénye ennek a demóhoz írt tükre. Ha az egyiket módosítod, a másikat és a `tests/rls_test.sql`-t is.
- Pecsét feltörése előtt senki, a házigazda sem kaphat meg más válaszát az adatbázisból. Elrejteni a felületen nem elég.
- A levelet csak a szerzője olvashatja. A köszöneteket a nap után csak a címzett.
- Felhasználói szöveg ne kerüljön `console.log`-ba vagy hibaüzenetbe.
- Más résztvevő sora nem megbízható: új adatmezőt az `app.js` `CLEAN` táblájába is vegyél fel, és attribútumba csak tisztított értéket írj.
- Beágyazott `<script>` és `on…=` eseménykezelő nem használható (az `index.html` CSP-je tiltja); külső forrásból ne tölts be semmit.
- A `service_role` kulcs és a belépőkódok ne kerüljenek a repóba.
- Az `index.html` stílusa az InnovationHUB vonaltérkép-arculat: színt csak a meglévő CSS-változókkal adj meg, és világos, sötét módban is nézd meg.
- Az ünnepi mód (`html.xmas`, az InnoXmas-látvány: `art/` háttérképek és a felső sáv karácsonyi logója (`art/logo-xmas.webp`), Shrikhand, Shantell Sans, Atkinson betűk) a téma-változókat írja át egy külön CSS-blokkban; új színt ott is csak változóként vegyél fel, és ünnepi módban is nézd meg világos, sötét és mobil nézetben. Nyomtatásra nem hathat.

- Háromféle résztvevő van: kitöltő (`PRE`), új kolléga rövid lappal (`MINI`) és vendég (`GUEST`). Ha valamelyik szabályán változtatsz, a `schema.sql` (`can_fill`, `can_mini`, `summary`), a `backend.js` tükre és mindkét teszt együtt változzon.

## Felépítés

- `app.js`: `build(docs)` a szerver soraiból felépíti az `S` állapotot; a nézetek (`R.*`) ebből rajzolnak; a műveletek (`A.*`) az `S`-t módosítják; a `toDocs(S)` és a `push()` a változott sorokat visszaírja.
- `backend.js`: `init / join / load / write / subscribe`, Supabase és demó megvalósítással.
- Egy sor a `docs` táblában: `kind` (pl. `fill`, `kudos`, `vote`, `state`), `owner` (személy vagy `-`), `key`, `data`.
- Részletes működés és elfogadási feltételek: `docs/SPEC.md`.
