# Időkapszula 2026

Webapp az Innovációs Osztály évzáró és tervezőnapjához (2026. december 17.). Mindenki előre, egyedül válaszol hét kérdésre; a válaszok a napon, a házigazda vezetésével, hét „pecsét” feltörésével nyílnak meg.

Az oldal statikus (GitHub Pages), az adatokat egy Supabase-adatbázis tárolja. A GitHub Pages önmagában nem tud közös adatot tárolni, ezért kell mellé az adatbázis.

## Mi van kész, és mi nincs kipróbálva

| Rész | Állapot |
|---|---|
| Felület, mind a 14 nézet, demó mód | Kész. `tests/e2e.py` végigkattintja két böngészőfülön és mobil szélességben. |
| Adatbázisséma és láthatósági szabályok | Kész. `tests/rls_test.sql` 51 ellenőrzése helyi Postgres 16-on átment. |
| Éles kapcsolat a Supabase-zel (belépés, mentés, élő frissítés) | Megírva, de **valódi Supabase-projekten még nem futott**. Az első élesítés után a `docs/FOPROBA.md` szerint ki kell próbálni. |
| GitHub Pages közzététel | A lépések lent; ebből a repóból még nem volt közzétéve. |

## Kipróbálás beállítás nélkül (demó mód)

Amíg a `config.js` üres, az app mintaadatokkal fut, egyetlen böngészőben.

```bash
python3 -m http.server 8000
# böngészőben: http://localhost:8000
```

A fejlécben a „Szereplő” listával váltasz ember között (a házigazda Stefanie), a „Fázis” gombokkal a nap szakaszai között. Két fülön két szereplő egyszerre is kipróbálható.

## Élesítés

### 1. Supabase-projekt

1. Hozz létre egy projektet a supabase.com-on, **EU-régióban** (pl. Frankfurt).
2. Authentication → Sign In / Providers → kapcsold be: **Allow anonymous sign-ins**.
3. SQL Editor: futtasd le a `supabase/schema.sql`, majd a `supabase/seed.sql` tartalmát.
4. Project Settings → API: másold ki a **Project URL**-t és a publikus (**anon** / publishable) kulcsot.

### 2. Beállítás

Írd be a két értéket a `config.js`-be. Ez a kulcs nyilvános lehet: az adatokat az adatbázis szabályai védik. A `service_role` kulcsot soha ne tedd a repóba.

### 3. GitHub

1. Új repó, a fájlok feltöltése a `main` ágra.
2. Settings → Pages → Source: **Deploy from a branch**, ág: `main`, mappa: `/ (root)`.
3. Egy-két perc múlva az oldal címe: `https://<felhasználó>.github.io/<repó>/`.

Ingyenes GitHub-fiókkal a Pages csak nyilvános repóból megy. A repóban személyes adatként csak a tíz keresztnév van (`supabase/seed.sql`, `backend.js` demóadatai); kódok és válaszok nincsenek.

### 4. Belépőlinkek

Supabase SQL Editorban (a cím helyére az oldal címe kerül):

```sql
select name, 'https://<felhasználó>.github.io/<repó>/#join=' || code as link from people order by ord;
```

Mindenki a saját linkjét kapja meg, külön üzenetben. A link a nevéhez tartozik.

QR-kód a linkekhez: nyisd meg az oldal `qr.html` lapját, illeszd be a fenti lekérdezés eredményét, és nyomtasd ki vagy töltsd le a kódokat. A kódok a böngészőben készülnek, a beillesztett linkek nem kerülnek sehova.

### 5. Főpróba

Menj végig a `docs/FOPROBA.md` listáján két eszközzel, mielőtt a linkek kimennek. Utána az adatokat állítsd alaphelyzetbe (a lista végén ott a parancs).

## A házigazda dolga az appban

A „Házigazda” nézetben: kitöltés lezárása, a nap indítása, pecsétek feltörése blokkonként, időzítő, parkoló, a nap lezárása, adatok mentése fájlba. A kitöltéseknél csak darabszámokat lát, tartalmat a pecsét feltöréséig ő sem.

## Adatok törlése a nap után

A megbeszélt rend: 30 nap múlva mentés (Házigazda → „Adatok mentése fájlba”), majd törlés. A levelek 2027 decemberéig maradnak.

```sql
delete from docs where kind <> 'letter' and kind <> 'state';
```

2027 decembere után a teljes projekt törölhető a Supabase felületén.

## Fejlesztőknek

- `index.html` – váz és stílus (InnovationHUB vonaltérkép-arculat, világos és sötét mód).
- `app.js` – nézetek (`R`), műveletek (`A`), az állapot felépítése a dokumentumokból (`build`) és visszaírása (`toDocs`, `push`).
- `backend.js` – adatréteg: Supabase és demó, azonos felülettel.
- `supabase/schema.sql` – táblák, láthatósági szabályok (`can_read`, `can_write`), a kliens által hívott függvények.
- `docs/SPEC.md` – a működés részletes leírása, elfogadási feltételekkel.

Tesztek:

```bash
# láthatósági szabályok, bármely üres Postgres-adatbázison
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/local_auth_stub.sql -f supabase/schema.sql -f supabase/seed.sql -f tests/rls_test.sql

# végigkattintás demó módban
pip install playwright && playwright install chromium
python3 tests/e2e.py
```

## Karakterképek

Másold a képeket a `people/` mappába (négyzetes, kb. 400×400 képpont, WebP vagy PNG), és a `people/people.js` fájlban add meg, kihez melyik tartozik:

```js
window.IDOKAPSZULA_AVATARS = { stefanie: 'stefanie.webp', balazs: 'balazs.webp' };
```

Akinek nincs képe, rajzolt manót kap. A repó nyilvános, tehát a feltöltött képek is azok lesznek.

## Biztonság: hasznos lekérdezések a házigazdának

A Supabase SQL Editorában futtathatók.

Hány eszközről lépett be egy-egy ember (ha valakinél váratlanul sok van, a linkje kikerülhetett):

```sql
select person, count(*) as eszkozok, max(at) as utolso_belepes from logins group by 1 order by 1;
```

Egy kiszivárgott link letiltása és új kiadása (a példában Csani; a régi link és minden eddigi eszköze azonnal érvényét veszti):

```sql
update people set code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16) where id = 'csani';
delete from logins where person = 'csani';
select name, '<OLDAL>/#join=' || code as link from people where id = 'csani';
```

Közös vagy kölcsön gépen a fejléc „Kilépés" gombjával lehet kijelentkezni. A Supabase irányítópultján a projekt tulajdonosa minden adatot lát, a láthatósági szabályok ott nem érvényesek.

## Adatvédelem

Az app névvel írt szövegeket tárol kollégákról egy külső felhőszolgáltatónál. Élesítés előtt érdemes egyeztetni a biztonsági és adatvédelmi felelőssel. A kitöltési szabály: munkacím szintű szöveg, bizalmas üzleti részlet és játékosadat nélkül.
