# Időkapszula 2026 – specifikáció (3. változat)

Csapat-időkapszula webapp az Innovációs Osztály évzáró és 2027-es tervezőnapjához.
Kilenc ember előre, egyedül kitölt hét kérdést; a napon a házigazda blokkonként „töri fel a pecséteket”, és a válaszok mindenkinél egyszerre válnak láthatóvá.

A viselkedés és a megjelenés referenciája a `prototype/index.html` (egyfájlos, kattintható prototípus mintaadatokkal). Ami ebben a dokumentumban és a prototípusban eltér, ott ez a dokumentum az irányadó.

## 1. Hol tart a megvalósítás

Ez a dokumentum a működést írja le; a megvalósítás ebben a repóban van, és ezt követi.

- A felület (`index.html`, `app.js`) kész, és minden képernyőt tartalmaz.
- Az adatréteg (`backend.js`) két módban fut: **demó** (beállítás nélkül, mintaadatokkal, egy böngészőben) és **éles** (Supabase-adatbázissal, több eszközről, közös állapottal).
- A láthatósági szabályokat (5. pont) élesben az adatbázis kényszeríti ki (`supabase/schema.sql`); a demó ugyanezeket JavaScriptben tükrözi (`backend.js`, `makeRules`). Ha az egyiket módosítod, a másikat is kell.
- A „Fázis” gombsor és a „Szereplő” választó a fejlécben csak demó módban létezik.

## 2. Szereplők és eszközök

| Szerep | Ki | Mit tehet |
| --- | --- | --- |
| Résztvevő | mind a 9 csapattag | Saját kitöltés; a megnyitott nézetek olvasása; szó, tipp, szavazat, jelölő, kártya, zseton, levél |
| Házigazda | 1 fő, egyben résztvevő is | Minden, amit a résztvevő, plusz: fázisváltás, pecsétfeltörés, aktuális blokk léptetése, időzítő, leleplezés, összevonás, szavazás indítása és lezárása, boríték léptetése, kiemelés, átsorolás, Kérés-lap szerkesztése, zsetonok felfedése, kitöltés újranyitása egy személynek |
| Jegyző | 1 kijelölt résztvevő (`is_scribe`) | Parkoló és „ki, mit, mikorra” lista szerkesztése |
| Kivetítő | külön eszköz, nem személy | Csak olvas: mindig azt a nézetet mutatja, amelyet a házigazda megnyitott; nagyobb betű, vezérlők nélkül |

A házigazda a napon telefonról vagy saját laptopról vezérel, a kivetítő külön böngészőablak (`/?display=<token>`). A prototípus „Kivetítő mód” gombja ezt a megjelenést mutatja.

A névsor konfiguráció (seed), nem kódba égetett lista. Kezdő névsor: Stefanie (házigazda), Balázs, Boti, Csani, Judit, Krisz, Matyi, Norbi, Petra, valamint Beni előzetes kitöltés nélkül és egy közös „Vendég” belépő (13. pont).

### „A te 2026-od"

Az 1. pecsét feltörése után a kezdőlapon minden előzetes kitöltő személyes összegzést lát: hány tételben volt benne, hány kollégával, kikkel a legtöbbet, mely fókusz(ok)ban volt a legerősebb, és hány jelölést kaptak a munkái. Csak már megnyílt adatból (1. pecsét tételei és jelölői) számol; a jelölések élőben frissülnek.

### Nyomtatható lapok

Az Összefoglalóból három lap nyomtatható (vagy menthető PDF-be a böngésző nyomtatási ablakából): az egyoldalas Kérés-lap, a hat fókuszkártya (két oldal), és a teljes összefoglaló. A lap a rejtett `#print` elembe épül, a nyomtatási stílus csak azt mutatja; nyomtatás idejére az oldal világos témára vált.

### Az új kolléga rövid lapja és az üdvözlések

Akinek nincs előzetes kitöltése, de nem vendég (`has_prefill = false`, `is_guest = false`; most Beni), kétlépéses rövid lapot tölt ki: öt téma, amivel foglalkozna (fókusszal; `fill/5`, a 6. pecséttel nyílik, és a Fókuszok nézetben a többiek kívánságai mellé kerül), valamint két válasz magáról: miben fejlődne, mit vár a csapattól és a cégtől (`fill/n`, az 5. pecséttel nyílik, a Címlapon jelenik meg). Köszönetet nem ír, a közös sikerről nem szavaz, „vezetném” zsetont nem tesz.

A kitöltők a 4. lépésben neki is írhatnak üdvözlést; ez nem kötelező, a lépés nélküle is kész. Az új kolléga is kap borítékot a Köszönetfalon, a szabályok ugyanazok, mint a többieknél.

### Karakterek

Mindenki mellett megjelenik egy karakter (fejléc, „Ki van kész”, borítékok, „A te 2026-od”, saját lap). A `people/people.js` adja meg, kinek van képe a `people/` mappában; akinek nincs, rajzolt manót kap a saját színével. A fájlnevet a kliens ellenőrzi, kép csak a saját oldalról tölthető be.

### Pecsétek, zárt nézetek, kész állapot (megjelenés)

- **Viaszpecsét:** a hét pecsét a kezdőlapon és a zárt nézeteken viaszpecsétként jelenik meg, három állapotban: zárt, hamarosan nyílik (a napon, a menetrend szerinti nyitás előtti 10 percben lüktet), feltört (kettérepedt, pipával). Alatta a nyitás időpontja, a napon visszaszámlálással („nyílik 10:20-kor · még 12 perc”). Az időpont a menetrendé; a pecsétet továbbra is csak a házigazda töri fel.
- **Pecséttörés:** amikor a házigazda feltör egy pecsétet, teljes képernyős rétegen a pecsét megremeg, megreped, a két fele szétcsúszik, konfetti hull (kb. 2 mp); ugyanez lejátszódik mindenkinél, aki éppen nézi az oldalt. Kivetítő módban előtte 3–2–1 visszaszámlálás fut. Csökkentett mozgás mellett csak áttűnés. A réteg csak rajzol, az állapothoz nem nyúl.
- **Zárt nézet:** minden zárt nézet a saját nevét, egy mondatot arról, mi lesz ott, a pecsétjét és a nyitás idejét mutatja, mögötte a leendő elrendezés elmosott, üres váza áll (`LOCKS` az `app.js`-ben). Valós válasz a nyitás előtt nem kerül a DOM-ba.
- **Fő gomb a nyitóképen:** a visszaszámláló alatt a szlogen és egy gomb áll, amely a kitöltés állapotát követi („Kezdem a kitöltést”, „Folytatom (n/7)”, „Kész – átnézem a válaszaim”); lezárás után „A nap menetrendje”, amely a pecsétsorhoz görget.
- **Kész állapot:** amikor valaki először látja készen a saját kitöltését a kezdőlapon, az oldal a házhoz görget, a saját ablaka kinyílik, konfetti hull. Ez eszközönként és személyenként egyszer fut le (`ik-celeb-<azonosító>` a böngészőben), az adatbázisba nem kerül.
- **Ház és lista:** a ház ablakára húzva vagy fókuszálva megjelenik az illető haladása („5/7”); a „Ki van kész” lista InnoXmas módban a ház alatt, összecsukható sorban áll. A csapatkép kártyái megfordulnak, kattintásra az illető ablakához ugranak.

### Letöltés emlékbe

A nap után (`utana`) a nyomtatás mellett letölteni is lehet; minden fájlt a böngésző állít elő, a szerverre semmi nem megy.

- **Köszönetek képként** (kezdőlap, Köszönetfal): a címzett a neki írt üzeneteket egyetlen PNG-képen töltheti le (éjkék háttér, a karaktere, az üzenetek kártyákon a szerző nevével). Csak a saját üzeneteiről készíthet képet, mert mások köszöneteit az adatbázis a nap után sem adja ki.
- **Saját lap letöltése**: a saját válaszok és a kapott üzenetek önálló HTML-fájlban (böngészőben megnyitható, onnan PDF-be menthető).
- **Összefoglaló letöltése** (Összefoglaló): a közös összefoglaló önálló HTML-fájlban, mindenkinek.
- **Minden válasz letöltése** (Összefoglaló, csak a házigazdának): az egy szavak, a kívánságok, a vendégek üzenete és mindenki saját lapja egy fájlban. A köszönetek és a magunknak írt levelek nincsenek benne.
- A letöltött fájlokban nincs szkript és gomb; a karakterképek az élő oldalról töltődnek be.

### Nem kötelező extrák

Két szabadon választható mező, külön sorfajtaként (`wish`, `lead`). Egyik sem számít bele a kitöltés „kész” állapotába, a létszámba vagy a sorsolásokba; aki nem ír, annál semmi nem hiányzik.

- **Kívánság a fára** (`wish`, kulcs: `w`): bárki, a vendég is, írhat egy legfeljebb 200 karakteres kívánságot 2027-re a kezdőlapon. A felolvasásig mindenki csak a sajátját látja, a házigazda is; az összesítő csak a darabszámot adja („n kívánság lóg a fán”). A napon a házigazda a kezdőlapon megnyitja („Kívánságok felolvasása”, `wishShown`), onnantól mindenki látja mindet név szerint, és már nem írhatók. A nap után megnyitás nélkül is olvashatók.
- **Vendég üzenete a csapatnak** (`lead`, kulcs: `m`): csak vendég írhatja (legfeljebb 800 karakter). Amíg a házigazda meg nem nyitja, csak a szerzője látja; a házigazda a 4. pecsét után a Köszönetfal alján annyit lát, hány üzenet vár, és megnyithatja („Megnyitom a vendégek borítékját”, `leadShown`). Ha senki nem írt, a Köszönetfalon semmi nem jelenik meg.
- A felület csak akkor mutatja ezeket, ha az adatbázis összesítője már ismeri őket (a `wishes` kulcs megjelent, lásd `XON`); régebbi adatbázis mellett az app változatlanul működik.

### InnoXmas (ünnepi mód)

A fejléc „InnoXmas” kapcsolója (alapból be, a választást a böngésző megjegyzi): az InnoXmas-látvány (karácsonyi falu háttér, papír-kártyák, cukorka-gombok, saját betűk), hóesés, konfetti a pecsétfeltörésnél, a közös sikerek kihirdetésénél, a levél lepecsételésénél és a nap zárásánál, valamint ajándékként megjelenő borítékok. Csökkentett mozgás beállításnál a hó és a konfetti nem fut. Hang nincs.

InnoXmas módban a kezdőlap (és a belépőoldal) tetején teljes szélességű nyitókép áll: a mézeskalács-falu, benne a tíz kolléga egész alakos karaktere (kattintásra szövegbuborékban megszólalnak; ez csak az adott eszközön látszik, nem kerül az állapotba), az InnoXmas felirat, és nyolc mézeskalács-figura, amely a nap kezdetéig (2026. december 17., 10:00) számol vissza. A kezdőlap alján csapatkép: a tíz kolléga és a két vendég (Peti, Zoli) portréja a karakterük nevével. A karakterek adatai a `people/people.js`-ben, a képek a `people/`, `people/full/`, `people/scene/` és `art/` mappában vannak. A kezdőlapon két további tábla áll egymás mellett. **Adventi ház:** a kék ház tíz ablaka a tíz kollégáé; akinek kész a kitöltése (minden lépése teljesült), annak kinyílik az ablaka, és megjelenik benne a karaktere, a névtáblája pedig aranyra vált. Ha valaki a nézés közben lesz kész, az ablaka animálva nyílik ki, a saját ablak nyílásakor konfetti hull. Csak a kész/nem kész állapotból rajzol, amelyet a kezdőlap amúgy is mindenkinek mutat. **A csapat fája:** az égősor 28 égőjéből annyi világít, amennyi a csapat összes lépéséből elkészült; a díszek a kollégák arcképei (akinek kész a kitöltése, annak a dísze fénylik), meglökhetők és húzhatók; a tíz szaloncukor kibontható, mindegyik egy üzenetet ad; a csillagra koppintva konfetti hull; a gyertyák akkor égnek, ha a nézőnek már nincs kitöltenivalója. A fa mellett további játékok: a rénszarvas orra kattintásra színt vált; az asztalon álló bejgliből szeletek vághatók, az utolsó után a fa megnevez egy „tettest” (egy másik kollégát), akinek a dísze elpirul; az asztali gyertya meglökve meggyújtja a fa gyertyáit, ha pedig már égnek, diszkó üzemmódot kapcsol; a fa körül minden nap máshol bújik egy manó, a megtalált napok számát a böngésző jegyzi meg (`ik-elves`); a „Ki hozza az ajándékot?” kapcsoló a Jézuska és a Télapó között vált; a csillag hét gyors koppintásra öt „szerencseszámot” sorsol. **Hangok:** a fa és a falu eseményeihez rövid, a böngészőben előállított csengők és zörejek tartoznak (hangfájl nincs); alapból ki vannak kapcsolva, a fa alatti „Hangok” gombbal kapcsolhatók, a választást a böngésző megjegyzi (`ik-sound`). Amit valaki a fával csinál, csak a saját eszközén látszik, nem kerül az állapotba, és az „A fa alaphelyzetbe” gombbal visszaállítható.

A nyitókép és a csapatkép felhasználói szöveget nem tartalmaz, kikapcsolt InnoXmas módban és nyomtatásban nem látszik.

### Saját lap

A nap után (és a napon, ha a borítékja már teljesen megnyílt) mindenki kinyomtathatja vagy PDF-be mentheti a saját lapját: a neki írt üzeneteket és a saját válaszait. Csak olyan adatból épül, amelyet az illető amúgy is lát.

### Szófelhő és példák

A Fókuszok nézet tetején a kívánságok leggyakoribb (legalább kétszer szereplő) szavai jelennek meg. A kitöltés szabad szöveges mezőiben példák állnak („pl. …”).

### Sorsoló

A házigazda-nézetben négy sorsolás indítható, bármelyik fázisban: triók az 1. blokkhoz, párok a sétához, három asztal a fő műhelyhez (az első név az asztalgazda; a házigazda nem lehet az), és a vörös csapat három szerepe (a házigazda nélkül). Az eredmény a közös állapotban (`state.draw`) él, és mindenki a kezdőlapon látja, a saját helyét kiemelve. Újrasorsolás előtt megerősítést kér.

## 3. Fázisok

Egy globális `phase` érték, amelyet csak a házigazda léptet.

| Fázis | Kitöltés | Pecsétek | Napi nézetek |
| --- | --- | --- | --- |
| `fill` (Kitöltés) | szerkeszthető | zárva, nem törhetők fel | zárva |
| `locked` (Lezárva) | csak olvasható | zárva, nem törhetők fel | zárva |
| `day` (A nap) | csak olvasható | a házigazda egyenként feltörheti | nyitva |
| `after` (Utána) | csak olvasható | mind nyitva | csak olvasható |

- A `fill → locked` váltás időzíthető (előző nap 18:00), kézzel is indítható.
- A házigazda egy-egy személynek újranyithatja a kitöltést (`fill_reopened`), amíg az adott pecsét nincs feltörve. Feltört pecséthez tartozó lépés már nem szerkeszthető.
- Napi nézetek: Egy szó, Piactér, Levél a jövőbe. Az Összefoglaló a házigazdának `day` fázistól, mindenkinek `after` fázistól látszik.

## 4. A hét előzetes kérdés

| # | Kérdés | Bevitel | Szabály |
| --- | --- | --- | --- |
| 1 | Mivel foglalkoztál 2026-ban, tételesen | Tételenként: szöveg (gépelés közben ajánláslista az osztály 2026-os témáiból, a választás a fókuszt is beállítja), időszak (Q1–Q4 vagy Egész év), fókusz (1–5 vagy Egyéb, a kérdés alatt magyarázattal és példákkal), kivel (0–8 kolléga) | Legalább 1 tétel. Nem kötelező kiegészítés: legfeljebb 3 rövid sor arról, amit utólag másképp csinálna (helyzet, nem kolléga); az 1. pecséttel nyílik, az Év-falon név nélkül, ábécérendben jelenik meg |
| 2 | Kedvenc 3–5 feladat vagy eredmény | A saját tételek megjelölése + egy mondat indoklás | Legalább 1 megnevezett tétel jelölve, indoklással; név nélküli tétel nem jelölhető; a felület jelzi, ha nem 3–5 |
| 3 | Egy nagy közös siker osztályszinten | Szöveg + típus (kézzelfogható / együttműködés) | Kötelező |
| 4 | Mindenkinek egy pozitív dolog vagy köszönet | 8 üzenet, címzettenként, max. 300 karakter, élő karakterszámlálóval | Mind a 8 kell |
| 5 | Öt konkrét dolog 2027-re | 5 sor: szöveg, fókusz, szerep (vezetném / részt vennék) | Mind az 5 kell |
| 6 | Mikor lennél elégedett 2027 végén | 3 mező: én, csapat, SZRT | Én és csapat kötelező, SZRT nem |
| 7 | Mit nem tudtál megcsinálni IT- vagy biztonsági korlát miatt | Max. 3 eset: mit akartál, min akadt el, mi lett volna az eredmény; nevek nélkül | Legalább 1 eset, vagy „Nem volt ilyen esetem” |

Egy személy akkor „kész”, ha mind a 7 lépés szabálya teljesül. A lépések pipái gépelés közben frissülnek. A kezdőlap mindenkinek csak a kész/nem kész állapotot mutatja, tartalmat soha.

Az öt fókusz: 1 Mandátum és MVP-gyár · 2 Intelligencia-réteg · 3 Élményökoszisztéma · 4 Mérhetőség és governance · 5 Szervezeti beágyazódás (+ Egyéb = 0).

## 5. Láthatósági szabályok (a legfontosabb rész)

Ezeket **a szerver** kényszeríti ki. A kliens soha nem kap olyan adatot, amelyet a felhasználó még nem láthat. Minden sorhoz tartozzon automatikus teszt.

1. Pecsétfeltörés előtt mindenki kizárólag a saját válaszait kapja meg. A házigazda sem lát többet.
2. A házigazda a kitöltésekről csak darabszámokat lát: személyenként a kész lépések számát és azt, hány köszönetet fog kapni. Tartalmat nem.
3. Egy pecsét feltörése után a hozzá tartozó adatkör minden belépett felhasználónak olvasható. Feltört pecsét nem zárható vissza.
4. Köszönetek (4. pecsét): a házigazda megnyitja egy személy borítékját, és üzenetenként lépteti. A szerver csak a már léptetett üzeneteket adja ki.
5. „Kitalálod, kié?”: a szerző és az indoklás csak a leleplezés után kerül a válaszba. A leleplezésig a tippekből csak a darabszám látszik, és mindenki a saját tippjét látja.
6. Közös siker szavazás: a lezárásig mindenki csak a saját pontjait és azt látja, hányan szavaztak már. Az állás a lezáráskor jelenik meg.
7. Piactér: a felfedésig mindenki csak a saját zsetonjait és azt látja, hányan tették le mind a hármat.
8. Levelek: a tartalmat a szerzőn kívül senki nem kapja meg, a házigazda sem. Lepecsételés után a szerző sem; megnyitás 2027. december 1. után. Látszik, hány levél van lepecsételve, de az nem, hogy kié.
9. A nap után a köszönetüzenetek csak a címzettnek és a feladónak olvashatók.

| Pecsét | Név | Megnyitott adat | Nézet | Menetrend |
| --- | --- | --- | --- | --- |
| 1 | Mivel foglalkoztam | minden tétel (1. kérdés) | Év-fal | 10:20 |
| 2 | Kedvencek | személyenként egy kedvenc, játékon keresztül | Kitalálod, kié? | 11:35 |
| 3 | Közös siker | 9 sikerkártya | Közös siker | 11:50 |
| 4 | Köszönetek | üzenetek, borítékonként léptetve | Köszönetfal | 12:15 |
| 5 | Vízió | víziómondatok három szinten | 2027 címlap | 14:00 |
| 6 | Öt dolog 2027-re | 45 kívánság | Fókusztérkép | 14:15 |
| 7 | IT-akadályok | elakadási esetek | Kérés-lap | 14:30 |

## 6. Adatmodell

```
Person      id, name, is_host, is_scribe, has_prefill, access_token, fill_reopened
Display     token                                  -- kivetítő eszköz
Setting     phase, current_block, vote_stage (merge|vote|closed), market_revealed,
            three_sentences, first90, sheet_owners, timer_end, timer_label, current_view
Seal        id (1–7), opened_at (null = zárva)

Entry       id, person_id, text, quarter (0–3), focus (0–5), is_favorite, favorite_why
EntryWith   entry_id, person_id                    -- kivel
EntryMark   entry_id, person_id, kind (0–2)        -- egyedi hármas: egy ember jelölőnként egyszer
Success     id, person_id, text, type (hard|soft), merged_into (null | success_id)
SuccessVote success_id, person_id, n               -- személyenként összesen max. 3 pont
Kudos       id, from_id, to_id, text (≤300)
Envelope    person_id, shown_count                 -- hány üzenet látszik már
Wish        id, person_id, text, focus (0–5), role (lead|join)
Vision      id, person_id, level (0 én | 1 csapat | 2 SZRT), text, highlighted
Blocker     id, person_id, want, block, result
NoBlocker   person_id                              -- „Nem volt ilyen esetem”
Word        person_id, morning, evening            -- egy szó 2026-ra, egy 2027-re

GuessRound  entry_id, position, revealed_at        -- személyenként egy kedvenc, rögzített véletlen sorrend
GuessTip    entry_id, person_id, guessed_person_id -- saját tételre nem lehet tippelni
TableCard   id, table (A|B|C), text, author_id (null = kiinduló hipotézis), starred  -- asztalonként max. 3 csillag
CardVote    card_id, person_id                     -- személyenként max. 2, csak csillagozott kártyára
Objection   id, text, role (0–2), fate (null|answer|commitment|decision)
SheetItem   id, kind (request|commitment|decision), text, depends_on, position   -- max. 5 / 5 / 3
Claim       person_id, kind (lead|pair|fan), point (0–5)   -- személyenként típusonként 1; házigazdának nincs lead
FocusCard   point (0–5), how, first_step, success_sign, needs, not_doing
Letter      person_id, text, sealed_at
Parking     id, text, done
Todo        id, text                               -- ki, mit, mikorra
```

A hat piactéri kulcspont (0–5): 1. Mandátum és MVP-gyár · IT-csomag · 2. Intelligencia-réteg · 3. Élményökoszisztéma · 4. Mérhetőség és governance · 5. Szervezeti beágyazódás.

Seed adatként a prototípus konstansaiból kell átvenni: `AGENDA` (11 blokk időtartammal, nyitómondattal és lépésekkel), `TABLES` (három asztal a kiinduló hipotézisekkel), `ROLES` (három vörös csapat szerep a kérdéseivel), `POINTS`, `SEALS`.

## 7. Képernyők és elfogadási feltételek

Útvonalak: `#kezdolap`, `#kitoltes`, `#egy-szo`, `#ev-fal`, `#kitalalod`, `#kozos-siker`, `#koszonetfal`, `#cimlap`, `#fokuszterkep`, `#keres-lap`, `#piacter`, `#level`, `#osszefoglalo`, `#hazigazda`.

**Keret (minden nézeten)**
- A menü egy vonal állomásokkal: a hét pecsét számozott állomás, zárva szaggatott, nyitva színes, az aktuális kitöltött.
- Ha fut időzítő, a felső sávban mindenkinél látszik; lejárat után pirosan túlfut (+mm:ss). Az idő a szerver órájához igazodik.
- Visszafordíthatatlan művelet előtt megerősítő ablak: pecsétfeltörés, szavazás lezárása, összevonás, zsetonok felfedése, levél lepecsételése.
- Zárt nézet megnyitásakor érthető üzenet: mi ez, és mikor nyílik.
- Minden művelet után a billentyűzetfókusz azon a vezérlőn marad, amelyet a felhasználó használt; a megerősítő ablak bezárása után visszatér a megnyitó gombra.
- Léptetés billentyűvel a kivetítéshez: a jobbra nyíl és a PageDown (prezentációs távirányító) az aktuális nézet következő lépését indítja (következő üzenet, leleplezés, következő kör).

**Kezdőlap**
- `fill` fázisban három lépésben elmagyarázza a működést: kitöltöd egyedül, lezárjuk, együtt nyitjuk ki.
- Saját kitöltés állapota és gombja; a kilenc ember állapota tartalom nélkül; a hét pecsét állapota.
- `day` fázisban „Most zajlik” kártya: az aktuális blokk, a hozzá tartozó megnyitott nézet gombja, a következő pecsét ideje.

**Saját kitöltés**
- Hét lépés; a pipák és az „n / 7 kész” jelző gépelés közben frissül.
- Minden módosítás azonnal mentődik, a mentés állapota időponttal látszik (Mentve 14:32 / mentés folyamatban / nem sikerült, újrapróbálom).
- Szöveget tartalmazó tétel törlése megerősítést kér; az utolsó lépésről „Kész, vissza a kezdőlapra” gomb vezet ki.
- Lezárás után minden mező csak olvasható, kivéve, ha a házigazda újranyitotta.

**Egy szó** (`day` fázistól)
- Reggel egy szó 2026-ról, a zárásnál egy 2027-re; a szavak szófalon jelennek meg.

**Házigazda-nézet** (csak házigazdának)
- „Most” kártya az aktuális blokkal: nyitómondat, lépések, időzítő indítása, a blokk pecsétjei, „Következő blokk”.
- Menetrend 11 sorral; bármelyik sor aktuálissá tehető.
- Pecsét csak `day` fázisban törhető fel, megerősítés után. Feltöréskor minden kliensen és a kivetítőn 3-2-1 visszaszámlálás fut, majd megnyílik a nézet. Csökkentett mozgás beállításnál a visszaszámlálás kimarad.
- Kitöltések ellenőrzése: személyenként kész lépések és kapott köszönetek száma, valamint „Újranyitás”.
- Időzítő (+5 perc, leállítás), parkoló, „ki, mit, mikorra”.

**Év-fal** (1. pecsét)
- Tételek négy oszlopban negyedévenként, fókusz szerinti színnel; szűrés személyre és fókuszra.
- „2026 számokban”, fókuszonkénti sávok, „ki kivel dolgozott” háló (a vonal vastagsága a közös tételek száma).
- Három jelölő tételenként; ki-be kapcsolható, egy ember jelölőnként egyszer.

**Kitalálod, kié?** (2. pecsét)
- Személyenként egy kedvenc kerül a játékba, rögzített véletlen sorrendben (legfeljebb 9 kör; a menetrend szerint 3 megy le).
- A tipp a leleplezésig módosítható; a saját tételére senki nem tippelhet.
- Leleplezés után: szerző, indoklás, hányan találták el, a saját tipp helyessége; oldalt találatlista.

**Közös siker** (3. pecsét), három szakasz
1. Összevonás: a házigazda két azonos kártyát összevon (megerősítéssel); a kártyán látszik a beírások száma.
2. Szavazás: fejenként 3 pont, egy kártyára több is adható, visszavehető; az állás rejtve, csak a „hányan szavaztak” látszik.
3. Eredmény: lezárás után pontszám szerinti sorrend, az első három kiemelve.
- A „2026 három mondatban” mezőt a házigazda írja, mindenki látja.

**Köszönetfal** (4. pecsét)
- Kilenc boríték; a házigazda megnyit egyet, és üzenetenként léptet.
- Egyszerre egy üzenet áll a „színpadon”: nagy betűvel, a feladó nevével, pontsorral, amely mutatja, hányadik üzenet a hányból. A korábbiak alatta, kisebb kártyákon.
- Teljesen megnyitott boríték gazdája kimásolhatja vagy letöltheti a saját lapját (PDF vagy kép).

**2027 címlap** (5. pecsét)
- Három oszlop (én, csapat, SZRT); a házigazda kiemelhet mondatokat.

**Fókusztérkép** (6. pecsét)
- Hat oszlop (öt fókusz + Egyéb), darabszámmal és a „vezetném” jelölések számával.
- Figyelmeztetés: „nincs, aki vezetné”, illetve „torlódás” 10 vagy több tételnél.
- A házigazda átsorolhat egy kívánságot másik fókuszra.

**Kérés-lap** (7. pecsét), négy lépés fülekkel
1. Esetek: az elakadási esetek és a jó kérés szabálya.
2. Három asztal: kiinduló hipotézisek (szaggatott keret) és új kártyák; asztalonként legfeljebb három kártya jelölhető „top 3”-nak. Saját kártya törölhető.
3. Vörös csapat: a három szerep kérdései, a megjelölt kártyák mint „csomag”, és az ellenvetések listája. Minden ellenvetés sorsot kap: megválaszoljuk / vállalás lesz belőle / nyitott döntés. Az utóbbi kettő automatikusan felkerül a lap megfelelő részére.
4. Kérés-lap: fejenként 2 szavazat a megjelölt kártyákra; a házigazda emeli át a kártyát kérésnek. A lap sorai szerkeszthetők (hogy a kérés megfeleljen a szabálynak), a nyitott döntéseknél „kin múlik” mező. Legfeljebb 5 kérés, 5 vállalás, 3 nyitott döntés. „Az első 90 nap” és „a két gazda” mező; a lap szövegként másolható és exportálható.

**Piactér** (`day` fázistól), két szakasz
1. Rejtett letétel: fejenként egy-egy „vezetném”, „társ lennék”, „szurkolok” zseton; mindenki csak a sajátját látja. A házigazda nem tehet le „vezetném” zsetont.
2. Felfedés után: minden zseton látszik és áthelyezhető; standonként jelzés (nincs vezető / több vezetné / van gazdája); standonként fókuszkártya öt mezővel, amelyet a stand gazdája, társa és a házigazda szerkeszthet.

**Levél a jövőbe** (`day` fázistól)
- Saját szövegmező; lepecsételés megerősítéssel, utána nem szerkeszthető és nem olvasható 2027. december 1-ig.

**Összefoglaló**
- Egy formázott oldalon: a három mondat, a három közös siker, a Kérés-lap három oszlopban, a fókuszgazdák táblázata az első lépéssel, a „ki, mit, mikorra” lista és a parkoló. Szövegként másolható, PDF-ként letölthető.

## 8. Élő szinkron

- Minden kliens a `docs` tábla változásaira iratkozik fel (Supabase Realtime); változáskor újraolvassa, amit láthat, és újrarajzol. Tartalékként 5 másodpercenként is frissít.
- Gépelés közben a nézet nem rajzolódik újra, csak amikor a mező elveszti a fókuszt.
- Mentés: a kliens a saját dokumentumait írja (személyenként és témánként külön sor), így két ember nem írja felül egymást. A közös állapotot (fázis, pecsétek, Kérés-lap, parkoló) csak a házigazda írja.
- Ismert korlát: ha ketten ugyanazt a közös kártyát vagy fókuszkártyát szerkesztik egyszerre, az utolsó mentés marad meg.

## 9. Belépés

- Mindenki személyes linket kap: `<az oldal címe>/#join=<kód>`. A kódot az adatbázis generálja (`supabase/seed.sql`), a repóban nincs benne.
- A böngésző névtelen Supabase-munkamenetet nyit, a kód beváltása (`claim`) ezt a személyhez köti. Egy ember több eszközről is beléphet ugyanazzal a linkkel.
- Kód nélkül a belépett böngésző semmit nem lát az adatokból.
- Elveszett vagy kiszivárgott kód: új kód az adatbázisban (`update people set code = ... where id = ...`), és a régi belépések törlése (`delete from logins where person = ...`).

## 10. Minőségi mérce

Ettől lesz az app megbízható a napon, amikor nincs második esély.

- **Megbízhatóság:** hálózatkiesésnél látható „nincs kapcsolat” sáv; a beírt szöveg helyben megmarad, és visszakapcsolódáskor felmegy. A napon 5 percenként automatikus mentés készül az adatbázisról.
- **Teljesítmény:** minden nézet 1 másodpercen belül megjelenik átlagos céges wifin, telefonon is.
- **Mobil:** a résztvevői nézetek telefonon teljes értékűek (390 px); érintési célpont legalább 40 px; vízszintes görgetés csak táblázatnál.
- **Kivetítő:** 1920×1080-on, 5 méterről olvasható betűméret; vezérlők nélkül.
- **Hozzáférhetőség:** WCAG 2.1 AA. Szövegkontraszt legalább 4,5:1, vezérlők kerete legalább 3:1 világos és sötét módban (a prototípus `--ctl` tokenje); teljes billentyűzetes kezelés; látható fókusz; nézetenként egy `h1`, a blokkcímek `h2`; a megerősítő ablak fókuszcsapdával, Esc-re zár; a zárt állapot szövegesen is ki van írva, nem csak színnel; `prefers-reduced-motion` tiszteletben tartása; érintési célpont érintőképernyőn legalább 44 px.
- **Szövegezés:** tegező, rövid, cselekvő mondatok; a gomb azt mondja, ami történik („Feltöröm”, „Lepecsételem”); a megerősítő kérdés megnevezi a következményt; a hibaüzenet megmondja, mit tegyen a felhasználó; ugyanarra a dologra mindenhol ugyanaz a szó (pecsét, boríték, zseton, kulcspont).
- **Üres és hibás állapotok:** minden lista üres állapota megmondja, mi fog ide kerülni; hiba esetén érthető magyar üzenet és újrapróbálás.
- **Főpróba-mód:** egy paranccsal betölthető és törölhető mintaadat (a prototípus seedje), hogy a nap előtt végigjátszható legyen.
- **Tesztek:** a láthatósági szabályok egység- és API-tesztjei; egy végponttól végpontig teszt, amely kilenc szimulált klienssel végigviszi a napot.
- **Nyomtatható tartalék:** pecsétenként nyomtatható nézet, a köszönetek címzettenként külön lapon.

## 11. Technikai keret

- Statikus oldal build lépés nélkül: `index.html`, `app.js`, `backend.js`, `config.js`. GitHub Pagesről fut.
- Adatbázis: Supabase (Postgres, EU-régió). Két tábla: `people` (névsor és kódok, a kliens közvetlenül nem olvassa) és `docs` (minden más, `kind / owner / key / data` sorokban), sorszintű szabályokkal.
- A kliens a `supabase-js` könyvtárat (2.45.4) és a betűtípusokat a repóból tölti be (`lib/`, `fonts/`); külső CDN és betűtípus-szolgáltató nincs.
- Az `index.html` tartalombiztonsági szabálya (CSP) csak saját szkriptet enged, beágyazott eseménykezelőt nem, és hálózati kapcsolatot csak a Supabase felé. Ezért beágyazott `<script>` és `on…=` attribútum nem használható.
- Más résztvevő sora nem megbízható bemenet: a `build()` előtt a `cleanDocs()` minden mezőt a várt típusra és értékkészletre szorít. Új mező felvételekor a `CLEAN` táblát is bővíteni kell, különben a mező kimarad.
- A kliens csak a `claim`, `leave`, `whoami`, `roster`, `summary` függvényt hívhatja (és a szabályok a `can_read`, `can_write`, `doc_ok` függvényt); a belső segédfüggvények közvetlenül nem hívhatók, mert RLS nélkül adnák ki a közös állapotot. Új, kliensből hívott függvényt a séma végén külön kell engedélyezni.
- A kártya szerzőjét az adatbázis állítja be a beküldő személyre, és utólag nem írható át (`card_author`). Szavazatból személyenként legfeljebb három írható (`vote_ok`). A házigazda az ellenőrző táblában látja, ki hány eszközről lépett be (`summary().devices`).
- A közös állapotot is tisztítja a kliens (`cleanState`); szavazatból személyenként legfeljebb három számít. Kiürített köszönetet a kliens nem töröl, hanem üresre ír.
- Az adatbázis minden írásnál ellenőrzi a kulcs formátumát és a dokumentum méretét (`doc_ok`). Azt, hogy ki kinek írt köszönetet, a nap előtt csak a házigazda kapja meg (`summary()`).
- A `config.js`-ben csak a projekt címe és a publikus kulcsa áll. A `service_role` kulcs soha nem kerül a repóba.
- Naplóba, hibaüzenetbe felhasználói szöveg nem kerül.

## 12. Ellenőrzés

- `tests/rls_test.sql`: a láthatósági szabályok tesztje bármely üres Postgresen (51 ellenőrzés).
- `tests/e2e.py`: végigkattintás demó módban két böngészőfülön, mobil szélességgel együtt.
- `docs/FOPROBA.md`: kézi főpróba élesben, két eszközzel. Ezt semmilyen automata teszt nem váltja ki.

## 13. Döntések

Eldőlt (2026. december 13.):

- A nap 2026. december 17., 10:00–18:00, csak személyes részvétellel. A kitöltés december 16-án 18:00-kor zárul.
- A köszönetek névvel jelennek meg.
- Ha valaki hiányzik, a tartalma megnyílik a többiekével együtt; a köszöneteit utólag, személyesen kapja meg, zsetont másnap tesz.
- Adatmegőrzés: 30 nap, utána export és törlés; a levelek 2027 decemberéig maradnak.
- Tizedik résztvevő: Beni (új gyakornok, ez az első napja). Neki nincs előzetes kitöltés (`has_prefill = false`): nem szerepel a „ki van kész” listán, nem ír és nem kap köszönetet, nincs borítékja, nem kerül be a „Kitalálod, kié?” körökbe, és a közös sikerről nem szavaz. A napon minden másban részt vesz: egy szó, jelölők, tippek, asztalkártyák, kártyaszavazás, zsetonok, levél.
- Vendég (`is_guest = true`, `has_prefill = false`): Zoli és Peti saját vendégbelépőt kap, külön résztvevőként (saját szó, szavazatok, zsetonok, levél); emellett marad egy közös „Vendég” tartalék belépő alkalmi vendégnek. Mindent lát, amit a résztvevők, és ugyanabban vehet részt, mint Beni; a link több eszközön is beváltható, de egy résztvevőként számít (egy szó, egy szavazatkészlet, egy zsetonsor, egy levél). Sorsolásba nem kerül, és a „hányan tették le / pecsételték le” létszámba nem számít bele.
- A megerősített fókuszkártya bekerül a gazda egyéni 2027-es céljai közé.

A megvalósításban így dőlt el (felülbírálható):

- Az oldal GitHub Pagesről fut, az adat Supabase-ben van; belépés személyes linkkel.
- A „Kitalálod, kié?” játékban a nyom a kedvenc indoklása, nem a feladat neve (az az Év-falon már névvel látszik).
- A nap után a köszöneteket csak a címzett látja (a feladó a sajátját).

Nyitott:

- Megfelel-e a céges adatkezelési és biztonsági szabályoknak, hogy a névvel írt szövegek külső felhőszolgáltatónál (Supabase, EU-régió) vannak. Élesítés előtt egyeztetendő.
- Szereposztás a napra (időgazda, jegyző, asztalgazdák, szerepjátékosok) és a terem.
