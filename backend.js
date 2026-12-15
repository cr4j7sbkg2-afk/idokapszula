/* Időkapszula 2026 – adatréteg.
   Két megvalósítás ugyanazzal a felülettel:
     - Supabase: éles üzem, a config.js-ben megadott projekttel. A láthatóságot az adatbázis kényszeríti ki
       (supabase/schema.sql, can_read / can_write).
     - Demó: ha a config.js üres. Minden a böngészőben fut mintaadatokkal; a szabályok alább JS-ben
       ugyanazok, mint az adatbázisban. Főpróbához és fejlesztéshez való.
   Felület:
     init()            -> { me, people }        me = null, ha még nincs beváltott belépőkód
     join(code)        -> me | null
     load()            -> { docs: [{kind, owner, key, data}], sum }
     write(changes)    -> { rejected: n }       changes: [{kind, owner, key, data}]  (data === null: törlés)
     subscribe(fn)     -> változáskor fn()
*/
window.Backend = (function () {
  'use strict';
  const K = (k, o, key) => k + '|' + o + '|' + key;
  const SHARED_READ = ['mark', 'cvote', 'word', 'card', 'obj', 'fcard'];

  /* ---------- a szabályok JS-tükre (csak a demó használja) ---------- */
  function makeRules(people, rows) {
    const st = () => (rows[K('state', '-', 'main')] || { data: {} }).data;
    const phase = () => st().phase || 'kitoltes';
    const sealOpen = n => phase() === 'utana' || !!(st().seals && st().seals[n - 1] && st().seals[n - 1].open);
    const fillSeal = k => ({ 1: 1, 2: 2, 3: 3, 5: 6, 6: 5, 7: 7, n: 5 })[k] || 99;
    const P = id => people.find(p => p.id === id);
    const all = () => Object.values(rows);
    const nonEmpty = r => String(r.data.text || '').trim() !== '';
    const kudosRank = (from, to) => all().filter(r => r.kind === 'kudos' && r.key === to && nonEmpty(r) && P(r.owner).ord < P(from).ord).length;
    const canFill = me => P(me).has_prefill && (phase() === 'kitoltes' || !!(st().reopen || {})[me]);
    const canMini = me => !P(me).has_prefill && !P(me).is_guest && (phase() === 'kitoltes' || !!(st().reopen || {})[me]);   /* új kolléga rövid lapja */
    const shown = ky => !!((st().guess || {}).shown || {})[ky];
    return {
      read(r, me) {
        const o = r.owner, ky = r.key;
        switch (r.kind) {
          case 'state': return true;
          case 'fill': return o === me || sealOpen(fillSeal(ky));
          case 'kudos': return o === me || (phase() === 'nap' && sealOpen(4) && kudosRank(o, ky) < ((st().env || {})[ky] || 0)) || (phase() === 'utana' && ky === me);
          case 'tip': return o === me || shown(ky);
          case 'vote': return o === me || st().vote === 'closed' || phase() === 'utana';
          case 'claim': return o === me || !!st().marketShown || phase() === 'utana';
          case 'letter': return o === me;
          case 'wish': return o === me || !!st().wishShown || phase() === 'utana';
          case 'lead': return o === me || !!st().leadShown || phase() === 'utana';
          default: return SHARED_READ.includes(r.kind);
        }
      },
      write(k, o, ky, me, old) {
        const nap = phase() === 'nap';
        switch (k) {
          case 'state': return P(me).is_host;
          case 'fill': return o === me && !sealOpen(fillSeal(ky)) && (canFill(me) || (canMini(me) && (ky === '5' || ky === 'n')));
          case 'kudos': return o === me && canFill(me) && !sealOpen(4);
          case 'tip': return o === me && nap && !shown(ky);
          case 'vote': return o === me && P(me).has_prefill && nap && st().vote === 'vote';
          case 'claim': case 'mark': case 'cvote': case 'word': return o === me && nap;
          case 'letter': return o === me && nap && !(old && old.data.sealed);
          case 'wish': return o === me && ky === 'w' && phase() !== 'utana' && !st().wishShown;
          case 'lead': return o === me && ky === 'm' && phase() !== 'utana' && !st().leadShown && !!P(me).is_guest;
          case 'card': case 'obj': case 'fcard': return o === '-' && nap;
          default: return false;
        }
      },
      summary(m) {
        const pre = people.filter(p => p.has_prefill), done = {}, korder = {}, tips = {};
        people.filter(p => !p.is_guest).forEach(p => {
          const k = all().filter(r => r.kind === 'kudos' && r.owner === p.id && nonEmpty(r)).length;
          done[p.id] = all().filter(r => r.kind === 'fill' && r.owner === p.id && r.data.done).length + (p.has_prefill && k >= pre.length - 1 ? 1 : 0);
          korder[p.id] = all().filter(r => r.kind === 'kudos' && r.key === p.id && nonEmpty(r)).sort((a, b) => P(a.owner).ord - P(b.owner).ord).map(r => r.owner);
        });
        all().filter(r => r.kind === 'tip').forEach(r => { tips[r.key] = (tips[r.key] || 0) + 1; });
        return {
          devices: null,
          done, korder: (P(m) && P(m).is_host) || phase() === 'nap' || phase() === 'utana' ? korder : {}, tips,   /* ki kinek írt: a nap előtt csak a házigazda látja */
          voted: all().filter(r => r.kind === 'vote' && Object.values(r.data.v || {}).reduce((a, b) => a + b, 0) >= 3).length,
          ready: all().filter(r => r.kind === 'claim' && !P(r.owner).is_guest && r.data.pair != null && r.data.fan != null && (r.data.lead != null || P(r.owner).is_host || !P(r.owner).has_prefill)).length,
          letters: all().filter(r => r.kind === 'letter' && !P(r.owner).is_guest && r.data.sealed).length,
          wishes: all().filter(r => r.kind === 'wish' && nonEmpty(r)).length,
          leads: P(m) && P(m).is_host ? all().filter(r => r.kind === 'lead' && nonEmpty(r)).length : null
        };
      }
    };
  }

  /* ---------- demó: mintaadatok ---------- */
  const DEMO_PEOPLE = ['Stefanie', 'Balázs', 'Boti', 'Csani', 'Judit', 'Krisz', 'Matyi', 'Norbi', 'Petra', 'Beni', 'Vendég'].map((n, i) => ({
    id: n.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), name: n, ord: i, is_host: i === 0, has_prefill: i < 9, is_guest: i === 10
  }));
  const HYPO = {
    A: ['Dedikált, védett környezet, ahol az IO önállóan épít és futtat MVP-t', 'Jóváhagyott AI-eszközök a céges munkaállomáson', 'Belső hely, ahol a kollégák elérik a kész MVP-ket', 'Nevesített IT-kapcsolattartó és vállalt átfutási idő a jegyeinkre'],
    B: ['Az IO viszi: probléma, prototípus, korlátozott pilot, bizonyíték', 'Az INI viszi: éles rendszer, integráció, üzemeltetés, skálázás', 'Átadási kapu előre rögzített feltételekkel', 'Az IO nem ír éles rendszerbe, és nem üzemeltet tartósan'],
    C: ['Zónaszabályzat: ki, mit, meddig futtathat', 'Mátrix: melyik adatosztály melyik eszközbe mehet, milyen formában', 'MVP-nyilvántartás gazdával, adatkörrel és lejárati dátummal', 'Naplózás, incidensrend, leállítási jog a BI-nál']
  };
  function initialState() {
    return { phase: 'kitoltes', block: 0, vote: 'merge', marketShown: false, wishShown: false, leadShown: false, three: '', seals: [1, 2, 3, 4, 5, 6, 7].map(() => ({ open: false, at: null })),
      reopen: {}, env: {}, envSel: null, guess: { i: 0, shown: {} }, merged: {}, hi: {}, wishFocus: {},
      sheet: { req: [], com: [], dec: [], first90: '', owners: '' }, parking: [], todo: [], timer: null, cer: null, view: 'kezdolap', draw: {} };
  }
  function demoSeed() {
    const rows = {}, put = (kind, owner, key, data) => { rows[K(kind, owner, key)] = { kind, owner, key, data }; };
    const pp = DEMO_PEOPLE, id = i => pp[i].id;
    put('state', '-', 'main', initialState());
    Object.keys(HYPO).forEach(t => HYPO[t].forEach((x, i) => put('card', '-', t + i, { t, text: x, by: null, star: false })));
    const pool = [['InnoPUB term sheet előkészítése', 3, 3], ['Journey MVP tesztelése', 1, 2], ['Diskurzusradar heti riport', 2, 1], ['CoLab Műhely szervezése', 5, 3], ['Telekom mobilitási pilot adatleírása', 2, 2], ['FDJ-tudáscsere előkészítése', 5, 3], ['Élményapp prototípus', 3, 2], ['Tudtad-e aloldal', 3, 1], ['KPI-szótár első vázlata', 4, 3], ['Ötlettár-tölcsér elemzése', 4, 1], ['InnoChallenge verseny lebonyolítása', 5, 0], ['Market Intelligence igényfelmérés', 2, 0], ['AI Sandbox igénylista', 1, 1], ['MVP-folyamat javaslat', 1, 2], ['Crash game tesztplatform', 1, 3], ['Álláspiaci helyzetkép', 2, 2], ['HR-díjtérkép', 2, 3], ['FutureWatch trendfigyelő indítása', 2, 0], ['Láthatatlan réteg pilot', 3, 0], ['InnovationHUB platform koncepció', 5, 2], ['Érettségfelmérés', 4, 0], ['Gyors játék prototípusok', 1, 1], ['INI fejlesztési szabályzat véleményezése', 1, 3], ['Igazgatósági eredménybemutató', 5, 3], ['Oddsfigyelő kísérlet', 2, 2], ['2027-es innovációs terv összeállítása', 4, 3], ['Reputációs munkacsoport', 0, 1]];
    const why = ['Mert a végén működő dolog lett belőle.', 'Mert sokat tanultam közben.', 'Mert jó volt együtt dolgozni rajta.', 'Mert először láttam, hogy valaki tényleg használja.', 'Mert a nulláról raktuk össze.', 'Mert kiderült, hogy gyorsabban megy, mint hittük.', 'Mert más területtel együtt csináltuk.', 'Mert ebből lett a legtöbb új ötlet.', 'Mert végre mérni is tudtuk.'];
    const st = ['Megnyitottuk az utat az InnoPUB felé', 'Egy év alatt ismert lett az osztály a cégben', 'Diák helyett működő prototípusokat mutattunk', 'Elindult az InnoPUB előkészítése', 'Megtartottuk az első CoLab Műhelyt', 'Összeszokott a csapat', 'Működő prototípusok minden fókuszra', 'Élő kapcsolat az FDJ-vel', 'Elkészült a 2027-es terv'];
    const kt = ['Köszönöm, hogy a szoros határidőknél mindig számíthattam rád.', 'Sokat tanultam abból, ahogy kérdezel.', 'Jó, hogy kimondod, amit más csak gondol.', 'Köszönöm a türelmedet a hosszú egyeztetéseken.', 'A prototípusaid nélkül nem hitték volna el.', 'Köszönöm, hogy mindig van egy jó szavad.'];
    const wp = [['MVP-folyamat végigvitele egy valós MVP-n', 1], ['Zónaszabályzat megírása a BI-val', 1], ['Havi vezetői MI-briefing', 2], ['Telekom-pilot GO/NO-GO', 2], ['Diskurzusradar szakterületi nézetek', 2], ['InnoPUB nyitás és programok', 3], ['Élményapp RFI és RFP', 3], ['Safe play réteg koncepció', 3], ['KPI-szótár és dashboard', 4], ['Negyedéves CoLab Műhely', 5], ['InnoChallenge 2027', 5], ['GitHub Egylet elindítása', 5], ['InnovationHUB platform élesítése', 5], ['Adatelemzői képzés', 0], ['Startup-pilot sablon', 1]];
    const v0 = ['Ha lesz egy MVP-m, amelyet valódi felhasználók használnak.', 'Ha kevesebbet egyeztetek, és többet építek.', 'Ha egy témának én vagyok a gazdája elejétől a végéig.'];
    const v1 = ['Ha öt MVP-t adtunk át, és legalább egy élesben fut.', 'Ha a szakterületek maguktól keresnek minket.', 'Ha van saját, védett környezetünk, és használjuk is.'];
    const v2 = ['Ha a cégnél természetes, hogy előbb kipróbálunk, aztán döntünk.', '', 'Ha az InnoPUB tele van.'];
    const bl = [['Játékosadat szegmentálása AI-val', 'KBB szintű adat nem tölthető fel AI-eszközbe', 'Gyorsabb célcsoport-validálás'], ['Prototípus megosztása kollégákkal', 'Nincs belső hely, ahol HTML-oldal közzétehető', 'Visszajelzés napok alatt, hetek helyett'], ['Döntés-előkészítő összefoglalása AI-val', 'FBB besorolás, a DLP figyeli a feltöltést', 'Fél nap helyett egy óra'], ['AI-eszköz előfizetése', 'A jegy hetekig tartó kézi ügyintézés', 'A pilot egy hónappal korábban indul'], ['Státuszoldal közzététele', 'Hiányzik a tárhely és az INI-jóváhagyás', 'A munkacsoport élő állapotot lát'], ['Fejlesztőeszköz telepítése a munkaállomásra', 'Nincs hozzá jogosultság', 'Helyben futtatható prototípus']];
    const w26 = ['', 'sűrű', 'építkezős', 'kanyargós', 'tanulós', 'gyors', 'türelmes', 'bátor', 'izgalmas'];
    for (let p = 0; p < 9; p++) {
      const mine = pool.map((x, i) => ({ x, i })).filter(o => o.i % 9 === p);
      const entries = mine.map(o => ({ id: 'e' + o.i, text: o.x[0], focus: o.x[1], q: o.x[2], with: (o.i % 2 ? [(o.i + 3) % 9] : [(o.i + 3) % 9, (o.i + 5) % 9]).map(id) }));
      const favs = {}; mine.filter(o => o.i < 18).forEach(o => { favs['e' + o.i] = why[o.i % 9]; });
      const norbi = p === 7;
      const rdo = ['Korábban kellett volna bevonni a szakterületet', 'Kevesebb párhuzamos témát vinnék egyszerre', 'Az elején rögzíteném, mi számít késznek', 'Hamarabb mutatnék félkész változatot'];
      put('fill', id(p), '1', { done: true, entries, redo: p % 2 ? [rdo[(p >> 1) % 4]] : [] });
      put('fill', id(p), '2', { done: true, favs });
      put('fill', id(p), '3', { done: true, text: st[p], type: p % 3 === 1 || p === 5 ? 'soft' : 'hard' });
      put('fill', id(p), '5', { done: true, wishes: [0, 1, 2, 3, 4].map(j => { const w = wp[(p * 4 + j * 3) % 15]; return { id: 'w_' + id(p) + '_' + j, text: w[0], focus: w[1], role: j === 0 && p !== 0 ? 'lead' : 'join' }; }) });
      put('fill', id(p), '6', { done: true, visions: [v0[p % 3], v1[(p + 1) % 3], v2[(p + 2) % 3]] });
      const hasB = p >= 1 && p <= 6;
      put('fill', id(p), '7', { done: hasB || p === 0 || p === 8, none: p === 0 || p === 8, blockers: hasB ? [{ id: 'b' + p, want: bl[p - 1][0], block: bl[p - 1][1], result: bl[p - 1][2] }] : [] });
      if (!norbi) for (let t = 0; t < 9; t++) if (t !== p) put('kudos', id(p), id(t), { text: kt[(p + t) % 6] });
      if (p) put('word', id(p), 'main', { a: w26[p], b: '' });
      if (p) put('claim', id(p), 'main', { lead: [0, 2, 3, 3, 5, 0, 3, 2][p - 1], pair: (p + 2) % 6, fan: (p + 4) % 6 });
      if (p >= 2) {
        const v = {}; [p, (p * 2) % 9, 2].forEach(i => { v['s_' + id(i)] = (v['s_' + id(i)] || 0) + 1; }); put('vote', id(p), 'main', { v });
        for (let o = 0; o < 9; o++) if (o !== p) put('tip', id(p), 'e' + o, { g: id((p + o) % 3 === 0 ? o : (o + p) % 9) });
      }
    }
    put('claim', 'beni', 'main', { lead: null, pair: 3, fan: 5 });
    /* az új kolléga rövid lapja és a neki írt üdvözlések */
    put('fill', 'beni', '5', { done: true, wishes: ['Saját AI-ügynök a heti riporthoz', 'Egy MVP végigkísérése az ötlettől a pilotig', 'Játékoskutatás a fiatal felnőttek körében', 'A CoLab Műhely szervezésében segíteni', 'Adatvizualizáció a Diskurzusradarhoz'].map((t, j) => ({ id: 'w_beni_' + j, text: t, focus: [5, 1, 3, 5, 2][j], role: 'join' })) });
    put('fill', 'beni', 'n', { done: true, grow: 'Szeretnék magabiztosabban prezentálni, és megtanulni gyorsan prototípust építeni.', expect: 'Türelmes mentorokat és olyan feladatokat, ahol számít a véleményem.' });
    ['Isten hozott! Kérdezz bátran, itt mindenki segít.', 'Örülünk, hogy jössz. Az első kávé az enyém.', 'Üdv a csapatban! Nálunk a félkész ötlet is ér.'].forEach((t, i) => put('kudos', id([1, 4, 6][i]), 'beni', { text: t }));
    return rows;
  }

  function Demo() {
    const KEY = 'idokapszula-demo-v3', AS = 'idokapszula-demo-as';
    let rows, subs = [];
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const save = () => set(KEY, JSON.stringify(rows));
    const read = () => { try { rows = JSON.parse(get(KEY)); } catch (e) { rows = null; } if (!rows || !rows[K('state', '-', 'main')]) { rows = demoSeed(); save(); } };
    read();
    /* a szereplő fülenként külön él (sessionStorage), így két fülön két ember próbálható ki egyszerre */
    const me = () => { try { return sessionStorage.getItem(AS) || 'balazs'; } catch (e) { return 'balazs'; } };
    window.addEventListener('storage', ev => { if (ev.key === KEY) { read(); subs.forEach(f => f()); } });
    return {
      demo: true,
      async init() { return { me: DEMO_PEOPLE.find(p => p.id === me()), people: DEMO_PEOPLE }; },
      async join() { return null; },
      async load() { const r = makeRules(DEMO_PEOPLE, rows); return { docs: JSON.parse(JSON.stringify(Object.values(rows).filter(x => r.read(x, me())))), sum: r.summary(me()) }; },
      async write(changes) {
        let rejected = 0;
        changes.forEach(c => {
          const r = makeRules(DEMO_PEOPLE, rows), k = K(c.kind, c.owner, c.key);
          if (!r.write(c.kind, c.owner, c.key, me(), rows[k])) { rejected++; return; }
          if (c.data === null) delete rows[k]; else rows[k] = { kind: c.kind, owner: c.owner, key: c.key, data: JSON.parse(JSON.stringify(c.data)) };
        });
        save(); return { rejected };
      },
      subscribe(f) { subs.push(f); },
      async leave() {},
      /* csak demó: szereplőváltás, fázis kényszerítése, visszaállítás */
      setIdentity(id) { try { sessionStorage.setItem(AS, id); } catch (e) {} },
      force(patch) { Object.assign(rows[K('state', '-', 'main')].data, patch); save(); },
      reset() { rows = demoSeed(); save(); }
    };
  }

  /* ---------- Supabase ---------- */
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Nem tölthető be: ' + src)); document.head.appendChild(s); }); }
  function Supa(cfg) {
    let sb, subs = [];
    const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return data; };
    return {
      demo: false,
      async init() {
        if (!window.supabase) await loadScript('lib/supabase.js');   /* supabase-js 2.45.4, a repóból kiszolgálva (nincs külső CDN) */
        if (!sb) sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
        const { data: s } = await sb.auth.getSession();
        if (!s || !s.session) { const { error } = await sb.auth.signInAnonymously(); if (error) throw error; }
        const me = await rpc('whoami');
        return { me: me || null, people: me ? await rpc('roster') : [] };
      },
      async join(code) { return await rpc('claim', { p_code: String(code).trim() }); },
      /* kilépés ezen az eszközön: a szerveren megszűnik az eszköz és a személy kapcsolata, a böngészőből törlődik a munkamenet */
      async leave() { try { await rpc('leave'); } catch (e) {} await sb.auth.signOut(); },
      async load() {
        const [d, sum] = await Promise.all([sb.from('docs').select('kind,owner,key,data'), rpc('summary')]);
        if (d.error) throw d.error;
        return { docs: d.data, sum: sum || {} };
      },
      async write(changes) {
        let rejected = 0;
        const ups = changes.filter(c => c.data !== null).map(c => ({ kind: c.kind, owner: c.owner, key: c.key, data: c.data }));
        if (ups.length) {
          const { error } = await sb.from('docs').upsert(ups, { onConflict: 'kind,owner,key' });
          if (error) for (const u of ups) { const r = await sb.from('docs').upsert(u, { onConflict: 'kind,owner,key' }); if (r.error) rejected++; }   /* egy hibás sor ne vigye a többit */
        }
        for (const c of changes.filter(c => c.data === null)) { const r = await sb.from('docs').delete().match({ kind: c.kind, owner: c.owner, key: c.key }); if (r.error) rejected++; }
        return { rejected };
      },
      subscribe(f) {
        subs.push(f);
        try { sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, () => subs.forEach(x => x())).subscribe(); } catch (e) {}
        setInterval(() => subs.forEach(x => x()), 5000);   /* tartalék, ha az élő csatorna megszakad */
      }
    };
  }

  return { create(cfg) { return cfg && cfg.supabaseUrl && cfg.supabaseAnonKey ? Supa(cfg) : Demo(); }, initialState };
})();
