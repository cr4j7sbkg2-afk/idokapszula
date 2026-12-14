# Főpróba élesben

Két eszköz kell (pl. laptop és telefon). Az egyiken a házigazda linkje, a másikon egy résztvevőé. Kb. 20 perc.

Ezeket a lépéseket automata teszt valódi adatbázison még nem futtatta; ha valamelyik nem az elvárt eredményt adja, az hiba.

## Belépés

- [ ] Link nélkül megnyitva az oldal belépőkódot kér, adatot nem mutat.
- [ ] Rossz kóddal hibaüzenet jön.
- [ ] A saját linkkel a fejlécben a helyes név áll; a házigazdánál megjelenik a „Házigazda” nézet.
- [ ] Ugyanaz a link egy második eszközön is beléptet, és az első is belépve marad.

## Kitöltés

- [ ] A résztvevő beír egy tételt; a lépések alatt megjelenik a „Mentve” felirat; újratöltés után a szöveg megvan.
- [ ] A házigazda eszközén a „Kitöltések ellenőrzése” táblában nő a résztvevő lépésszáma, tartalom nem látszik.
- [ ] A résztvevőnél az Év-fal zárva van.
- [ ] Beni linkjével: nincs kitöltés, a kezdőlap ezt elmagyarázza.
- [ ] A Vendég linkjével (két eszközről is): a kezdőlap elmagyarázza a közös belépőt; sorsolásban nem szerepel.

## Lezárás és a nap

- [ ] Házigazda: „Kitöltés lezárása”. A résztvevő mezői néhány másodpercen belül nem írhatók.
- [ ] Házigazda: „Újranyitás” egy embernek. Nála újra írható, másnál nem.
- [ ] Házigazda: „A nap indítása”, majd az 1. pecsét feltörése. A résztvevő eszközén **magától** megjelenik a jelzés, és megnyílik az Év-fal. (Ez az élő frissítés próbája; ha csak 5 másodperc késéssel jön, a Realtime nincs bekapcsolva, de az app így is működik.)
- [ ] 2. pecsét: a résztvevő tippel; a házigazdánál nő a tippek száma; leleplezés után mindkét eszközön látszik a megfejtés.
- [ ] 3. pecsét: szavazás indítása, a résztvevő szavaz; a „hány ember szavazott” szám nő, az állás a lezárásig nem látszik.
- [ ] 4. pecsét: a házigazda megnyit egy borítékot, és léptet. A résztvevő eszközén ugyanaz az üzenet jelenik meg, a következők nem.
- [ ] 7. pecsét: a résztvevő új kártyát vesz fel egy asztalra; a házigazdánál megjelenik.
- [ ] Piactér: a zsetonok a felfedésig rejtve vannak, utána látszanak.
- [ ] Levél: lepecsételés után a szerző sem látja; a házigazdánál csak a darabszám nő.

## A nap után

- [ ] Házigazda: „A nap lezárása”. Az Összefoglaló mindenkinél megnyílik.
- [ ] A Köszönetfalon mindenki csak a saját lapját látja.
- [ ] „Adatok mentése fájlba” letölt egy JSON-fájlt.

## Visszaállítás a főpróba után

Supabase SQL Editorban (a névsor és a kódok megmaradnak):

```sql
delete from docs;
```

Utána futtasd le újra a `supabase/seed.sql`-t.
