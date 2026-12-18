/* ============ Időkapszula 2026 – az alkalmazás ============
   Egy állapotobjektum (S), nézetenként egy render-függvény (R), eseménykezelés delegálással (A).
   Az S a szerverről olvasott dokumentumokból épül fel (build), a helyi változások dokumentumokként
   mennek vissza (toDocs + push). Hogy ki mit láthat és írhat, azt az adatbázis dönti el (supabase/schema.sql);
   a kliens csak azt rajzolja ki, amit megkapott. Konfiguráció nélkül demó módban fut (backend.js). */
const BE = Backend.create(window.IDOKAPSZULA_CONFIG || {}), DEMO = !!BE.demo;
let PEOPLE = [], P = [], HOST = 0, ME = null, SUM = {}, S = null, BASE = {};
const pid = i => PEOPLE[i].id;
const ix = id => PEOPLE.findIndex(p => p.id === id);
const PRE = i => !!(PEOPLE[i] && PEOPLE[i].has_prefill);          /* van-e előzetes kitöltése */
const PF = () => PEOPLE.map((_, i) => i).filter(PRE);
const NPRE = () => PF().length;
const GUEST = i => !!(PEOPLE[i] && PEOPLE[i].is_guest);              /* vendég: közös belépő, sorsolásba és létszámba nem számít */
const NCORE = () => PEOPLE.filter(p => !p.is_guest).length;
const MINI = i => !!PEOPLE[i] && !PRE(i) && !GUEST(i);                /* új kolléga: rövid lapot tölt ki (két lépés), és üdvözlő borítékot kap */
const FILLS = i => PRE(i) || MINI(i);                                /* van-e bármilyen kitöltése */
const NST = i => PRE(i) ? 7 : 2;                                     /* hány lépésből áll a kitöltése */
/* karakterek: a people/people.js adja meg, kinek van képe; akinek nincs, saját rajzolt manót kap */
const AVA = window.IDOKAPSZULA_AVATARS || {};
const av = (p, cls) => { const f = PEOPLE[p] && AVA[pid(p)], ok = typeof f === 'string' && /^[A-Za-z0-9_.-]{1,60}\.(webp|png|jpg|jpeg|svg)$/.test(f);
  return `<span class="av${cls ? ' ' + cls : ''}" data-l="${p % 5 + 1}" data-v="${p % 3}">${ok ? `<img src="people/${f}" alt="" loading="lazy">` : '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="hat" d="M8 18 20 2 32 18Z"/><circle class="pom" cx="20" cy="3.5" r="3"/><circle class="face" cx="20" cy="26" r="11"/><rect class="band" x="7" y="15.5" width="26" height="4.5" rx="2.2"/><circle class="eye" cx="16" cy="25.5" r="1.4"/><circle class="eye" cx="24" cy="25.5" r="1.4"/><path class="smile" d="M15.5 30Q20 34 24.5 30"/></svg>'}</span>`; };
/* ---- InnoXmas-nyitókép: mézeskalács-falu a csapat karaktereivel, mézeskalács-visszaszámláló, csapatkép.
   A látvány és a szövegbuborékok az InnoXmas 2026 oldalról származnak. Csak InnoXmas módban látszik (CSS), felhasználói szöveget nem tartalmaz. ---- */
const CHARS = window.IDOKAPSZULA_CHARS || {}, XGUESTS = Array.isArray(window.IDOKAPSZULA_GUESTS) ? window.IDOKAPSZULA_GUESTS : [];
const IDOK = k => typeof k === 'string' && /^[a-z0-9_-]{1,30}$/.test(k);
const DAY0 = Date.parse('2026-12-17T10:00:00+01:00');   /* a nap kezdete */
const VPOS = {balazs:{x:50,b:34,h:12,tx:50,tb:41,th:7.5,d:.1,a:'bell'}, judit:{x:37,b:31,h:13.5,tx:30,tb:39,th:8,d:.18,a:'sway'}, beni:{x:63,b:30,h:14,tx:70,tb:38,th:8.5,d:.2,a:'walk'}, matyi:{x:44,b:17,h:17,tx:52,tb:29,th:9.5,d:.45,a:'sled'}, boti:{x:25,b:17,h:21,tx:21,tb:27,th:11.5,d:.5,a:'throw'}, stefanie:{x:70,b:18,h:21,tx:66,tb:27,th:11.5,d:.5,a:'chat'}, krisz:{x:79,b:16,h:23,tx:84,tb:26,th:12.5,d:.55,a:'chat2'}, csani:{x:9,b:4,h:36,tx:14,tb:12,th:17,d:.95,a:'pillow'}, norbi:{x:21,b:5,h:34,tx:38,tb:12,th:16.5,d:.9,a:'pillow2'}, petra:{x:88,b:5,h:25,tx:79,tb:13,th:11,d:.9,a:'breathe'}};
const VSAY = {csani:['Párnacsata! A diótörő sosem hátrál.', 'Ez taktikai visszavonulás volt, nem menekülés.'], norbi:['Ezt a párnát a műhelyben teszteltük. Sajnos.', 'Elf-szabály: aki nevet, az kap még egyet.'], boti:['Világít az orrom, repül a párnám.', 'Szaloncukorért cserébe abbahagyom. Talán.'], petra:['Csss, az őzike most ismerkedik.', 'Ő a legújabb kolléga. Neki még nem kell kitöltenie semmit.'], stefanie:['Ezt a kakaót is beírom a 2027-es tervekbe.', 'A pálcám cukorból van, de a határidő nem.'], krisz:['Hó-hó-hó! A szakáll a sajátom, a kakaó is.', 'Idén mindenki jó volt. Szinte mindenki.'], balazs:['Mindenki a főtérre! Csütörtök 10-kor csengetek!', 'Bimm-bamm! Már csak a kitöltésed hiányzik.'], beni:['Friss mézeskalács, az inas sütötte!', 'Az első hetem, és máris pékmester vagyok.'], judit:['Mennyből az angyal… a többit fejből tudom.', 'Kívánságot fogadok, csak szépen kérd.'], matyi:['Virgács fel, szánkó le! Ki jön velem?', 'Nem vagyok gonosz Krampusz, csak gyors.']};
let TFLIP = null;   /* érintőképernyőn az éppen megfordított csapatkártya */
let VB = null, vbT = 0, vbN = {};   /* az éppen látszó szövegbuborék: csak ezen az eszközön, nem kerül az állapotba */
const cdNow = () => { let u = Math.max(0, Math.floor((DAY0 - Date.now()) / 1000)); const d = Math.floor(u / 86400); u %= 86400; const h = Math.floor(u / 3600); u %= 3600; return [d, h, Math.floor(u / 60), u % 60].map(v => String(Math.min(v, 99)).padStart(2, '0')).join(''); };
const cdText = () => Date.now() < DAY0 ? 'Évzáró és tervezőnap: csütörtök 10:00' : 'Megjött a nap! Együtt nyitjuk ki.';
const WORDMARK = '<span class="wm-inno">Inno</span><span class="wm-x">X</span><span class="wm-mas">mas</span>';
const heroCta = () => { if (!S) return ''; const n = doneCount(S.me), t = NST(S.me);
  if (canFill()) return `<a class="xh-cta" href="#kitoltes">${n === 0 ? 'Kezdem a kitöltést' : n < t ? `Folytatom (${n}/${t})` : 'Kész – átnézem a válaszaim'}</a>`;
  return `<button type="button" class="xh-cta" data-act="scrollto" data-v="pecsetek">A nap menetrendje</button>`; };
const xhero = () => { const c = cdNow(), cols = ['#E0243A', '#1F9A5E', '#F2B23D', '#2F6FD6'];
  return `<section class="xhero" aria-label="InnoXmas">
    <picture class="bg"><source media="(max-aspect-ratio: 4/5)" srcset="art/village-tall.webp"><img src="art/village-wide.webp" alt="" fetchpriority="high"></picture><div class="shade"></div><span class="moon" aria-hidden="true"></span>
    <div class="villagers">${Object.keys(VPOS).filter(k => IDOK(k) && CHARS[k] && PEOPLE.some(q => q.id === k)).map(k => { const v = VPOS[k], nm = (PEOPLE.find(q => q.id === k) || {}).name || '';
      return `<button type="button" class="villager" data-act="vsay" data-v="${k}" aria-label="${esc(nm)} a faluban" style="--x:${v.x}%;--b:${v.b}%;--h:${v.h};--tx:${v.tx}%;--tb:${v.tb}%;--th:${v.th};z-index:${Math.round(v.d * 10) + 1}"><span class="vanim v-${v.a}"><img src="people/scene/${k}.webp" alt="" draggable="false" decoding="async"></span><span class="vname">${esc(nm)}</span>${VB && VB.k === k ? `<span class="vbubble">${esc(VB.t)}</span>` : ''}</button>`; }).join('')}</div>
    <p class="wordmark xh-title" aria-label="InnoXmas">${WORDMARK}</p>
    <div class="countdown"><div class="phase" id="cdPhase">${cdText()}</div>
      <div class="balls" aria-hidden="true">${[['d', 'nap'], ['h', 'óra'], ['m', 'perc'], ['s', 'mp']].map(([k, l], g) => `<div class="ballgroup"><div class="pair">${[0, 1].map(j => `<span class="gbm" data-k="${g * 2 + j}" style="color:${cols[g]}"><svg viewBox="0 0 100 130"><use href="#gbm"/></svg><b>${c[g * 2 + j]}</b></span>`).join('')}</div><small>${l}</small></div>`).join('')}</div></div>
    <p class="xh-slogan" aria-hidden="true">Előre megírjuk. <em>Együtt nyitjuk ki.</em></p>${heroCta()}
  </section>`; };
setInterval(() => { if (S && new Date().getSeconds() % 15 === 0) document.querySelectorAll('[data-wst]').forEach(el => { const s = SEALS[+el.dataset.wst - 1]; if (!s) return; const t = sealText(s); if (el.textContent !== t) el.textContent = t;
    const a = el.closest('.wseal'), w = (a || el.closest('.lock') || document).querySelector('.wax'), st = sealState(s); if (w && !w.classList.contains(st)) { w.classList.remove('open', 'soon', 'closed'); w.classList.add(st); if (st === 'open') { const nb = w.querySelector('b'); if (nb) nb.textContent = ''; } } if (a && !a.classList.contains(st)) { a.classList.remove('open', 'soon', 'closed'); a.classList.add(st); } });
  const g = document.querySelectorAll('.xhero .gbm'); if (!g.length) return; const c = cdNow(), ph = $('#cdPhase'), t = cdText(); if (ph && ph.textContent !== t) ph.textContent = t;
  g.forEach(el => { const b = el.querySelector('b'), d = c[+el.dataset.k]; if (b && b.textContent !== d) { b.textContent = d; el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } }); }, 1000);
const xteam = () => { const cards = PEOPLE.filter(q => IDOK(q.id) && CHARS[q.id]).map(q => ({id:q.id, name:q.name, char:CHARS[q.id]})).concat(XGUESTS.filter(g => g && IDOK(g.id) && typeof g.name === 'string' && typeof g.char === 'string' && !CHARS[g.id]));
  return cards.length ? `<section class="xteam" aria-label="Az Innováció karácsonyi csapata"><p class="wordmark" aria-hidden="true">${WORDMARK}</p><p class="xt-sub">Az Innováció karácsonyi csapata, 2026</p>
    <div class="xt-grid">${cards.map(c => { const win = !!CALPOS[c.id] && PEOPLE.some(q => q.id === c.id), line = (VSAY[c.id] || [])[0] || 'Vendégségbe jön a műhelybe.';
      return `<figure><button type="button" class="xt-card${TFLIP === c.id ? ' flip' : ''}" data-act="tcard" data-v="${c.id}" aria-label="${esc(c.name)}, ${esc(String(c.char))}${win ? '. Ugrás az ablakához.' : ''}"><span class="fr"><img src="people/full/${c.id}.webp" alt="" loading="lazy" width="640" height="640"></span><span class="bk"><i>„${esc(line)}”</i>${win ? '<u>Megnézem az ablakát</u>' : ''}</span></button><figcaption><b>${esc(c.name)}</b><span>${esc(String(c.char))}</span></figcaption></figure>`; }).join('')}</div></section>` : ''; };

let dhT = 0, dhWas = null;
const doneHint = now => { if (dhWas === false && now && !celebDone()) { clearTimeout(dhT); dhT = setTimeout(() => { if (S && isDone(S.me) && !celebDone() && view().id === 'kitoltes') { FX.burst(60); toast('Megvan mind! A kezdőlapon kinyílt az ablakod.'); } }, 2500); } if (!now) clearTimeout(dhT); dhWas = now; };
/* ---- nem kötelező extrák: kívánság a fára (bárki), üzenet a csapatnak (vendég). Külön sorok az adatbázisban; a kitöltés „kész” állapotába nem számítanak bele. ---- */
const XON = () => SUM && typeof SUM.wishes === 'number';   /* az adatbázis ismeri-e már az új sorfajtákat; amíg nem, a felület sem mutatja őket */
const xextra = () => { if (!XON()) return ''; const open = S.wishShown || S.phase === 'utana', can = !open, mine = S.xwish[S.me] || '', all = P.map((_, p) => p).filter(p => (S.xwish[p] || '').trim());
  const wish = `<div class="frame xwishf" id="kivansag"><div class="bar"><h2 class="eyebrow">Kívánság a fára · nem kötelező</h2><span class="chip line">${SUM.wishes || 0} kívánság lóg a fán</span></div>
      ${open ? (all.length ? `<p class="note">A kívánságaink 2027-re:</p><div class="xwlist">${all.map(p => `<div class="xw"><span class="chip">${av(p, 's')}${esc(P[p])}</span><p>${esc(S.xwish[p])}</p></div>`).join('')}</div>` : '<p class="mut">Idén senki nem akasztott kívánságot a fára.</p>')
        : `<label class="lbl" for="xwish">Mit kívánsz a csapatnak 2027-re? Egy mondat elég. A zárásig csak te látod, ott együtt olvassuk fel, név szerint.</label>
           <div class="xwrow"><input id="xwish" type="text" maxlength="200" autocomplete="off" placeholder="Azt kívánom, hogy 2027-ben…" value="${esc(mine)}"${dis(can)}><small class="mut" id="xwishc">${mine.length} / 200</small></div>
           <p class="fine" style="margin-top:8px">Automatikusan mentjük. Ha üresen hagyod, semmi nem történik.</p>
           ${ME.is_host && S.phase === 'nap' ? `<div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-act="wish-show"${dis((SUM.wishes || 0) > 0)}>Kívánságok felolvasása</button><span class="mut">Csak te látod ezt a gombot. Előtte te sem látod mások kívánságát.</span></div>` : ''}`}</div>`;
  const lm = S.xlead[S.me] || '', lopen = S.leadShown || S.phase === 'utana';
  const lead = GUEST(S.me) && !lopen ? `<div class="frame xleadf" id="uzenet"><div class="bar"><h2 class="eyebrow">Üzenet a csapatnak · nem kötelező</h2><span class="chip line">csak te látod</span></div>
      <label class="lbl" for="xlead">Ha szeretnél, írj pár mondatot a csapatnak. A Köszönetkör végén külön borítékként nyílik ki. Ha üresen hagyod, nem lesz boríték, és senki nem veszi észre.</label>
      <textarea id="xlead" maxlength="800" style="min-height:120px" placeholder="Kedves csapat! …"${dis(true)}>${esc(lm)}</textarea><small class="mut" id="xleadc">${lm.length} / 800</small></div>` : '';
  return lead + wish; };
/* a vendégek borítékja a Köszönetfal végén: csak akkor látszik bármi, ha van üzenet (a házigazdának a megnyitás előtt csak a darabszám) */
const leadBox = () => { if (!XON()) return ''; const open = S.leadShown || S.phase === 'utana', msgs = P.map((_, p) => p).filter(p => GUEST(p) && (S.xlead[p] || '').trim());
  if (open) return msgs.length ? `<div class="frame xleadbox"><div class="bar"><h2 class="eyebrow">Boríték a vendégeinktől</h2></div><div class="xwlist">${msgs.map(p => `<div class="xw big"><span class="chip">${av(p, 's')}${esc(P[p])}</span><p>${esc(S.xlead[p])}</p></div>`).join('')}</div></div>` : '';
  return ME.is_host && S.phase === 'nap' && sealOpen(4) && (SUM.leads || 0) > 0 ? `<div class="frame xleadbox"><div class="bar"><h2 class="eyebrow">Még egy boríték</h2><span class="chip line">${SUM.leads} üzenet a vendégeinktől</span></div><p class="note">A köszönetkör végén nyisd meg: a vendégek üzenete a csapatnak. Addig te sem látod a tartalmát.</p><div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-act="lead-show">Megnyitom a vendégek borítékját</button></div></div>` : ''; };
/* ---- adventi ház: akinek kész a kitöltése, annak kinyílik az ablaka, és megjelenik benne a karaktere. Csak a kész/nem kész állapotból rajzol, amit a kezdőlap amúgy is mutat. ---- */
const CALPOS = {judit:[20.5,27,8.5,17], stefanie:[45.8,27,8.6,14.5], matyi:[70.6,27.5,10,15.5], csani:[20.5,46,8.5,17], norbi:[45.5,47,9,13.5], krisz:[71,47.5,9,17], petra:[15.2,74,19,15], boti:[72,73,8.5,10.5], beni:[45.5,12.5,8.5,7.5], balazs:[44.6,71,11.6,18.5]};
const calAt = {}; let calInit = false;
const celebKey = () => 'ik-celeb-' + pid(S.me);
const celebDone = () => { try { return localStorage.getItem(celebKey()) === '1'; } catch (e) { return true; } };
const celebMark = () => { try { localStorage.setItem(celebKey(), '1'); } catch (e) {} };
const isDone = i => i >= 0 && FILLS(i) && doneCount(i) === NST(i);
const xcal = () => { const now = Date.now(), ids = Object.keys(CALPOS).filter(k => CHARS[k] && PEOPLE.some(q => q.id === k)); if (!ids.length) return '';
  const st = ids.map(k => { const i = PEOPLE.findIndex(q => q.id === k), open = isDone(i); if (open && !(k in calAt)) calAt[k] = calInit ? now : 0; if (!open) delete calAt[k];
    /* a saját ablak első megpillantása: konfetti, az oldal a házhoz görget, az ablak most nyílik ki */
    if (open && i === S.me && FX.on && !celebDone()) { celebMark(); calAt[k] = now + 900; setTimeout(() => { const h = document.querySelector('.xhouse'); if (h) h.scrollIntoView({block:'center', behavior:RM ? 'auto' : 'smooth'}); }, 250); setTimeout(() => { FX.burst(130); SND.bell(); toast('Kész! Kinyílt az ablakod az adventi házon.'); }, 1500); }
    return {k, i, name:PEOPLE[i].name, open, el:open ? now - calAt[k] : 0, d:doneCount(i), t:NST(i)}; });
  calInit = true; const n = st.filter(x => x.open).length;
  return `<section class="xpanel xcal"><p class="xp-kick">az adventi ház</p><h2 class="xp-title">Kinek világít már az ablaka?</h2><p class="xp-lede">Akinek kész a kitöltése, annak kinyílik az ablaka, és kinéz rajta a karaktere. <b>${n} / ${st.length}</b> ablak nyitva.</p>
    <div class="xhouse" role="group" aria-label="Adventi ház: ${n} / ${st.length} ablak nyitva"><img class="himg" src="art/calendar.webp" alt="" loading="lazy">
      ${st.map(x => { const [l, t, w, h] = CALPOS[x.k], just = x.open && x.el < 3200;
        return `<span class="flap ${x.open ? 'open' : 'closed'}${just ? ' just' : ''}${x.i === S.me ? ' mine' : ''}" id="ablak-${x.k}" tabindex="0" role="img" aria-label="${esc(x.name)}: ${x.open ? 'kész, az ablak nyitva' : x.d + ' / ' + x.t + ' lépés'}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%${just ? `;--d:${-x.el}ms` : ''}"><span class="fprog">${x.open ? 'kész' : x.d + '/' + x.t}</span><span class="inner">${x.open ? `<img src="people/full/${x.k}.webp" alt="" loading="lazy">` : ''}</span><span class="leaf"><span class="front" style="background-size:${(100 / w * 100).toFixed(2)}% ${(100 / h * 100).toFixed(2)}%;background-position:${(l / (100 - w) * 100).toFixed(2)}% ${(t / (100 - h) * 100).toFixed(2)}%"></span><span class="back"></span></span>${x.open ? '' : '<span class="twinkle"></span>'}</span>`; }).join('')}
      ${st.map(x => { const [l, t, w, h] = CALPOS[x.k]; return `<span class="plaque${x.open ? ' open' : ''}" style="left:${l + w / 2}%;top:${t + h}%"><i class="holly"></i><b>${esc(x.name)}</b></span>`; }).join('')}</div>
    <details class="whodone"><summary>Ki van kész? <b>${n} / ${st.length}</b> · a teljes lista</summary><div class="row">${st.map(x => `<span class="chip ${x.open ? 'good' : 'warn'}">${av(x.i, 's')}${esc(x.name)} · ${x.open ? 'kész' : x.d + '/' + x.t}</span>`).join('')}</div></details></section>`; };

/* ---- a csapat karácsonyfája: az égősor a csapat haladását mutatja, a díszek a kollégák; a díszek meglökhetők, a szaloncukor kibontható.
   Amit valaki a fával csinál, csak a saját eszközén látszik, és nem kerül az állapotba. A szaloncukor-üzenetek az InnoXmas oldalról származnak. ---- */
const TREE = [{top:96,bot:250,w:108,n:4,fill:'#36946A',back:'#1A5B44'}, {top:172,bot:380,w:168,n:6,fill:'#2C8460',back:'#16503B'}, {top:286,bot:522,w:218,n:8,fill:'#247453',back:'#134835'}, {top:404,bot:672,w:266,n:10,fill:'#1D6647',back:'#0F402F'}], TX = 380, TW = 760, TH = 820;
const ORNPOS = [[380,206],[298,322],[462,318],[242,452],[380,428],[518,456],[196,604],[318,578],[444,592],[566,608]], SZCPOS = [[334,168],[428,176],[250,282],[510,276],[208,398],[558,392],[300,508],[468,506],[262,650],[500,652]];
const CANDLES = [[300,372],[460,372],[210,514],[330,512],[430,512],[552,514],[152,664],[262,664],[498,664],[608,664],[380,244],[380,664]];
const RING = {judit:'#FFD3E2', stefanie:'#F2C14E', matyi:'#E0243A', csani:'#E0243A', norbi:'#2AA36D', krisz:'#FFFDF8', petra:'#9CB8FF', boti:'#C98A5A', beni:'#E0A35A', balazs:'#F2C14E'};
const FORT = ["2027-ben a meetinged lehetett volna egy e-mail. Az e-mailed meg egy emoji.", "Nálunk a szerencse nem véletlen. Szigorúan szabályozott.", "Az idei ötös találatod: egy jó csapat. A hatoshoz kell még egy kávé.", "Prototípust építesz, nem katedrálist. Holnapra legyen kész.", "Kaparj tovább: a legjobb ötlet mindig a második réteg alatt van.", "Jövőre valaki megint kimondja, hogy ezt AI-jal pár perc alatt megcsináljuk. Te leszel az.", "A bejgli is csak MVP volt, amíg valaki ki nem találta a diós verziót.", "A szaloncukrod szerint 2027-ben mindenki megtalálja a némítás gombot.", "Az év legfontosabb KPI-ja: hány szaloncukrot ettél meg, mielőtt valaki észrevette.", "Egy jó ötlethez három dolog kell: egy kis bátorság, egy kis idő és valaki, aki azt mondja: miért ne?", "Jövőre is lesz egy prezentáció, ami „csak pár dia”. Negyvenkettő lesz.", "A te szaloncukrod zselés. Ez nem hiba, hanem feature.", "2027-ben egy ötleted túléli a harmadik megbeszélést is. Vigyázz rá, ritka példány.", "A Teams szerint elérhető vagy. A szaloncukor szerint pihenned kéne.", "Ma minden pilot zöldre vált. Kivéve a fenyőt, az eleve zöld.", "Ami első hallásra butaság, az a második körben innováció.", "Az év végi sprint után jön a legfontosabb: a kanapésprint.", "Valaki megint „gyors kérdéssel” jön. Tíz perc lesz belőle, de megéri.", "A szerencséd jövőre is a csapatodban lesz. A fán csak a díszek lógnak.", "Ez a szaloncukor nem kalóriát tartalmaz, hanem motivációt. Legalábbis ezt mondjuk.", "Jövőre egy promptod olyan jól sikerül, hogy bekeretezed.", "A legjobb workshop az, ahol a végén tényleg marad valami a táblán.", "2027 a bátor kísérletek éve. A bátortalanoké majd 2028.", "Ma a stand-up is ülve lesz. Ünnep van.", "A fa alatt nemcsak ajándék van, hanem háromheti backlog is. Ma ne nézz oda.", "Jövőre is elhangzik: „Ezt mi is meg tudjuk csinálni.” És meg is csináljátok.", "Ha akadozik a wifi, az a manók műve. Ők is karácsonyi videókat töltenek.", "Valaki szép mondatot írt rólad. Csütörtökön megtalálod a fa alatt.", "Az innováció olyan, mint a mézeskalács: elsőre mindig kicsit odakap a széle.", "2027-ben eggyel kevesebb jóváhagyás kell majd. Ez is valami.", "A szerencse azokat szereti, akik előbb tesztelnek, és csak utána vitatkoznak.", "Ez a cukor száz százalékban határidőmentes.", "Jövőre egy Excel-táblád olyan szép lesz, hogy megkérdezik, melyik ügynökség csinálta.", "A kávégép jövőre is ott lesz, amikor a legnagyobb szükséged van rá. Ő a csapat csendes hőse.", "Egy jó demó többet ér száz diánál. Egy rossz demó viszont tanulságosabb.", "Az év legjobb meetingje az lesz, amelyik öt perccel korábban véget ér.", "Jövőre a „majd megnézzük” helyett ezt mondod: „megnéztük, működik”.", "A Jézuska tudja, hány ötletet tettél idén a fiókba. Jövőre vegyél elő kettőt.", "Mára a legjobb esélyed: még egy szelet bejgli.", "Kihúztuk a számaidat: 1 csapat, 10 manó, 0 stressz. Telitalálat.", "Valaki jövőre ellesi a trükködet. Tanítsd meg neki szívesen, attól lesz igazi.", "2027-ben lesz egy nap, amikor minden elsőre lefut. Írd fel a dátumot.", "A legjobb dashboard az, amelyikre a vezetők tényleg ránéznek. Jövőre sikerül.", "Az ötletedet ma még csak te érted. Jövő ilyenkor már mindenki a magáénak mondja.", "A karácsonyi hangulat nem metrika, de ma nálunk minden mérőszám zöld.", "Ha elakadsz, kérdezz. Ha nem akadtál el, kérdezz akkor is, hátha valaki más igen.", "Ennek a szaloncukornak a kicsomagolása tovább tartott, mint egy beszerzés. Majdnem.", "A sikered titka jövőre is ugyanaz: jó emberek és jó kérdések.", "Mától hivatalosan is manó vagy. A sapka nem kötelező, de erősen ajánlott.", "Ez volt az utolsó szaloncukor a fán. Viccelünk. Mindig van még egy."];
let szGone = {}, xMsg = null, szN = Math.floor(Math.random() * FORT.length);
const TR0 = () => ({nose:0, bej:6, blush:null, who:0, whoT:[], starT:[], lit:false, party:false, tip:0, dlg:0});
let TR = TR0(), trT = [];
const NOSEC = ['#E0243A', '#2AA36D', '#2F6FD6', '#F2C14E', '#FF8FB1'], ELFPOS = [[700,760],[36,560],[600,300],[150,250],[720,520],[430,742],[86,770]];
const today = () => Math.floor(Date.now() / 864e5);
const elves = () => { try { const a = JSON.parse(localStorage.getItem('ik-elves') || '[]'); return Array.isArray(a) ? a.filter(n => Number.isInteger(n)).slice(-400) : []; } catch (e) { return []; } };
const xr = () => { if (S && document.querySelector('.xtree') && !typing()) render(); };   /* időzített frissítés: csak ha a fa látszik, és senki nem gépel */
const later = (f, ms) => { trT.push(setTimeout(f, ms)); };
/* hangok: a böngészőben előállított rövid csengők és zörejek, hangfájl nélkül. Alapból ki van kapcsolva, a választást a böngésző megjegyzi. */
const SND = (() => { let ctx = null, on = false; try { on = localStorage.getItem('ik-sound') === '1'; } catch (e) {}
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const tone = (f, o) => { const c = on && ac(); if (!c) return; const t = c.currentTime + (o.at || 0), d = o.dur || .4, os = c.createOscillator(), g = c.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.glide) os.frequency.exponentialRampToValueAtTime(Math.max(30, f + o.glide), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .2, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + d); os.connect(g).connect(c.destination); os.start(t); os.stop(t + d + .05); };
  const noise = o => { const c = on && ac(); if (!c) return; const d = o.dur || .15, b = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); src.buffer = b; fl.type = 'bandpass'; fl.frequency.value = o.freq || 6000; fl.Q.value = o.q || 2; g.gain.value = o.vol || .15; src.connect(fl).connect(g).connect(c.destination); src.start(c.currentTime + (o.at || 0)); };
  return { get on() { return on; }, set(v) { on = !!v; try { localStorage.setItem('ik-sound', on ? '1' : '0'); } catch (e) {} if (on) ac(); },
    bell() { [[1,.22],[2.76,.08],[5.4,.05],[8.93,.03]].forEach(([m, v]) => tone(1046 * m, {dur:1.4, vol:v})); },
    jingle() { for (let i = 0; i < 8; i++) noise({at:i * .07 + Math.random() * .03, dur:.12, vol:.12, freq:7000 + Math.random() * 2500, q:8}); },
    pop() { tone(620, {type:'triangle', dur:.12, vol:.18, glide:500}); }, paper() { noise({dur:.25, vol:.08, freq:2500, q:.7}); },
    honk(n) { const f = [220,247,196,262][(n || 0) % 4]; tone(f, {type:'sawtooth', dur:.32, vol:.12, glide:-30}); tone(f * 1.5, {type:'square', dur:.3, vol:.04}); },
    clink() { tone(2093, {dur:.6, vol:.12}); tone(3136, {dur:.45, vol:.06, at:.02}); }, whoosh() { noise({dur:.5, vol:.12, freq:900, q:.6}); },
    chime() { [784,988,1175,1568].forEach((f, i) => tone(f, {dur:.7, vol:.1, at:i * .09})); }, fanfare() { [523,659,784,1047,784,1047].forEach((f, i) => tone(f, {type:'triangle', dur:.35, vol:.12, at:i * .12})); },
    ignite() { noise({dur:.4, vol:.1, freq:1800, q:.4}); tone(300, {dur:.4, vol:.05, glide:400}); }, tick() { tone(1800, {type:'square', dur:.03, vol:.03}); } }; })();
const bejSvg = n => `<svg viewBox="0 0 90 46"><ellipse cx="45" cy="38" rx="44" ry="8" fill="#FFFDF8" stroke="#C9922B" stroke-width="1.5"/>${n > 0 ? `<rect x="6" y="14" width="${Math.max(10, n * 11)}" height="22" rx="10" fill="#C98A4B"/><rect x="6" y="14" width="${Math.max(10, n * 11)}" height="7" rx="4" fill="#E3B07A"/>` : ''}${Array.from({length:n}, (_, i) => `<g transform="translate(${10 + i * 11 + 9} 25)"><circle r="9" fill="#E9C995" stroke="#B87A4E" stroke-width="1"/><path d="M0 0 m-1 0 a1 1 0 0 1 2 0 a3 3 0 0 1 -5 0 a5 5 0 0 1 9 0 a7 7 0 0 1 -13 1" fill="none" stroke="#3A2418" stroke-width="1.6"/></g>`).join('')}</svg>`;
const tierPath = (e, t) => { const r = e.w / e.n; let d = `M${TX} ${e.top + t} Q${TX - e.w * .42} ${e.top + (e.bot - e.top) * .62 + t} ${TX - e.w} ${e.bot + t}`; for (let c = 0; c < e.n; c++) d += ` a${r} ${r * .95} 0 0 0 ${2 * r} 0`; return d + ` Q${TX + e.w * .42} ${e.top + (e.bot - e.top) * .62 + t} ${TX} ${e.top + t}Z`; };
const tpos = (x, y) => `left:${(x / TW * 100).toFixed(2)}%;top:${(y / TH * 100).toFixed(2)}%`;
const xtree = () => { const fl = PEOPLE.map((_, i) => i).filter(FILLS); if (!fl.length) return '';
  const tot = fl.reduce((a, i) => a + NST(i), 0), got = fl.reduce((a, i) => a + doneCount(i), 0), nb = TREE.reduce((a, e) => a + e.n, 0), lit = tot ? Math.round(got / tot * nb) : 0, cols = ['#F2C14E', '#FF8FB1', '#9CB8FF', '#FFFDF8', '#E0243A'];
  let bi = 0; const bulbs = TREE.map(e => { const v = e.w / e.n; let h = `<path d="M${TX - e.w + 8} ${e.bot - 2} ${Array.from({length:e.n}, () => `a${v - 4} ${((v - 4) * .82).toFixed(2)} 0 0 0 ${2 * v - 1} 0`).join(' ')}" fill="none" stroke="#0B3226" stroke-width="1.6"/>`;
    for (let c = 0; c < e.n; c++) { const x = TX - e.w + v + c * 2 * v, y = e.bot + v * .66, on = bi < lit, col = cols[bi % cols.length]; bi++; h += `<rect x="${x - 3}" y="${(y - 11).toFixed(1)}" width="6" height="5" rx="1" fill="#8C7B5A"/><circle class="bulb${on ? ' on' : ''}" cx="${x}" cy="${y.toFixed(1)}" r="6.5" fill="${on ? col : '#38524A'}" style="color:${col}"/>`; } return h; }).join('');
  const mine = !FILLS(S.me) || isDone(S.me), burn = mine || TR.lit, ev = elves(), day = today(), elfHere = !ev.includes(day), ep = ELFPOS[day % ELFPOS.length], ids = Object.keys(CHARS).filter(k => IDOK(k) && PEOPLE.some(q => q.id === k)).slice(0, ORNPOS.length), left = SZCPOS.filter((_, y) => !szGone[y]).length;
  return `<section class="xpanel xtree"><p class="xp-kick">a karácsonyfa</p><h2 class="xp-title">A csapat fája</h2><p class="xp-lede">Lökd meg a díszeket, bontsd ki a szaloncukrot, és koppints a csillagra.</p>
    <div class="tree-stage${burn ? ' lit' : ''}${lit >= nb || TR.party ? ' party' : ''}"><svg viewBox="0 0 ${TW} ${TH}" aria-hidden="true">
      <ellipse cx="${TX}" cy="742" rx="340" ry="26" fill="rgba(0,0,0,.35)"/><rect x="352" y="650" width="56" height="92" rx="6" fill="#6B3E24"/><path d="M360 660 V738 M380 662 V740 M398 660 V738" stroke="#563019" stroke-width="3"/><path d="M318 704 L442 704 L432 760 L328 760Z" fill="#E0243A"/><path d="M318 704 L442 704 L440 716 L320 716Z" fill="#F2C14E"/>
      <g class="tiers">${TREE.map(e => `<path d="${tierPath(e, 8)}" fill="${e.back}"/><path d="${tierPath(e, 0)}" fill="${e.fill}"/><path d="M${TX} ${e.top + 2} Q${TX - e.w * .42} ${e.top + (e.bot - e.top) * .62} ${TX - e.w + 2} ${e.bot - 2}" fill="none" stroke="rgba(196,240,214,.35)" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>
      <g>${bulbs}</g>
      <g>${CANDLES.map(([x, y]) => `<g class="tcandle" transform="translate(${x} ${y - 24})"><rect x="-3.5" y="0" width="7" height="20" rx="1.5" fill="#FFF6DE"/><rect x="-3.5" y="0" width="7" height="4" fill="#E0243A"/><path class="fl" d="M0 -14 C5 -6 4 -1 0 0 C-4 -1 -5 -6 0 -14Z" fill="#FFC94A"/></g>`).join('')}</g>
      <rect x="10" y="664" width="118" height="12" rx="3" fill="#8E5A39"/><path d="M22 676 L18 760 M116 676 L120 760" stroke="#6B3E24" stroke-width="7" stroke-linecap="round"/><path d="M8 664 Q69 650 130 664 L128 672 L10 672Z" fill="#FFFDF8"/>
      <g transform="translate(650 590)"><path d="M18 78 L14 150 M34 80 L32 150 M78 80 L80 150 M92 78 L98 150" stroke="#6B3E24" stroke-width="8" stroke-linecap="round"/><ellipse cx="56" cy="72" rx="48" ry="26" fill="#A8693F"/><path d="M14 64 Q-6 40 6 14 L22 22 Q18 46 30 58Z" fill="#A8693F"/><ellipse cx="2" cy="12" rx="17" ry="13" fill="#B87A4E"/><path d="M8 2 Q14 -22 30 -30 M18 -10 Q30 -10 34 -20 M-4 0 Q-12 -22 -26 -28 M-10 -12 Q-22 -10 -26 -18" stroke="#E9D7B5" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="-4" cy="8" r="2.6" fill="#1D1B33"/><path d="M40 60 Q56 70 72 60" stroke="#E0243A" stroke-width="6" fill="none"/><circle cx="56" cy="70" r="5" fill="#F2C14E"/><path d="M96 60 q14 -6 12 8" stroke="#A8693F" stroke-width="7" fill="none" stroke-linecap="round"/></g></svg>
      <button type="button" class="ov star" data-act="star" aria-label="Csillag" style="${tpos(TX, 66)}"><svg viewBox="-50 -50 100 100"><path d="M0 -46 L11 -15 L44 -14 L18 6 L27 38 L0 19 L-27 38 L-18 6 L-44 -14 L-11 -15Z" fill="#F2C14E" stroke="#C9922B" stroke-width="3" stroke-linejoin="round"/><circle r="11" fill="#E0243A"/><circle r="5" fill="#FF8FB1"/></svg></button>
      <button type="button" class="ov nose" data-act="nose" aria-label="A rénszarvas orra" style="${tpos(636, 604)};background:${NOSEC[TR.nose % NOSEC.length]};box-shadow:0 0 14px 4px ${NOSEC[TR.nose % NOSEC.length]}"></button>
      <button type="button" class="ov tcan${Date.now() - TR.tip < 1300 ? ' tip' : ''}" data-act="candle" aria-label="Gyertya: lökd meg" style="${tpos(44, 622)}"><svg viewBox="0 0 40 90"><ellipse cx="20" cy="86" rx="18" ry="5" fill="#C9922B"/><rect x="11" y="24" width="18" height="62" rx="3" fill="#FFF6DE"/><path d="M11 40 h18 M11 56 h18 M11 72 h18" stroke="#E0243A" stroke-width="4"/><path class="cfl" d="M20 2 C28 12 27 20 20 22 C13 20 12 12 20 2Z" fill="#FFC94A"/><path d="M20 22 v4" stroke="#333" stroke-width="2"/></svg></button>
      <button type="button" class="ov bej" data-act="bejgli" aria-label="Bejgli: vágj egy szeletet. ${TR.bej} szelet van még." style="${tpos(100, 652)}">${bejSvg(TR.bej)}</button>
      ${elfHere ? `<button type="button" class="ov elf" data-act="elf" aria-label="Valami mocorog itt" style="${tpos(ep[0], ep[1])}"><svg viewBox="0 0 30 40"><path d="M6 16 L15 0 L24 16Z" fill="#2AA36D"/><circle cx="15" cy="0" r="3" fill="#F2C14E"/><circle cx="15" cy="21" r="8" fill="#F3C9A6"/><circle cx="12" cy="20" r="1.3" fill="#1D1B33"/><circle cx="18" cy="20" r="1.3" fill="#1D1B33"/><path d="M12 24 q3 2 6 0" stroke="#1D1B33" fill="none"/><path d="M6 15 h18 v3 h-18z" fill="#fff"/><rect x="9" y="29" width="12" height="11" rx="3" fill="#E0243A"/></svg></button>` : ''}
      ${ids.map((k, n) => { const i = PEOPLE.findIndex(q => q.id === k), f = AVA[k], ok = typeof f === 'string' && /^[A-Za-z0-9_.-]{1,60}\.(webp|png|jpg|jpeg|svg)$/.test(f);
        return `<button type="button" class="ov orn${isDone(i) ? ' done' : ''}${TR.blush === k ? ' blushing' : ''}" aria-label="${esc(PEOPLE[i].name)}, ${esc(String(CHARS[k]))}" style="${tpos(ORNPOS[n][0], ORNPOS[n][1])}"><span class="hook"></span><span class="bauble" style="--ring:${RING[k] || '#F2C14E'}"><span class="ball">${ok ? `<img src="people/${f}" alt="" loading="lazy" draggable="false">` : ''}<span class="blush"></span></span><span class="cap"></span></span><span class="label">${esc(PEOPLE[i].name)}</span></button>`; }).join('')}
      ${SZCPOS.map(([x, y], n) => { if (szGone[n]) return ''; const c = ['#FF8FB1', '#F2C14E', '#8FE3D1', '#9CB8FF', '#E0243A'][n % 5];
        return `<button type="button" class="ov szc" data-act="szc" data-v="${n}" aria-label="Szaloncukor: bontsd ki" style="${tpos(x, y)};animation-delay:${(-n * .7).toFixed(1)}s"><svg viewBox="-30 -14 60 28"><path d="M-30 -9 L-16 -4 L-30 0 L-16 4 L-30 9 L-14 9 L-14 -9Z" fill="${c}" opacity=".9"/><path d="M30 -9 L16 -4 L30 0 L16 4 L30 9 L14 9 L14 -9Z" fill="${c}" opacity=".9"/><rect x="-15" y="-9" width="30" height="18" rx="4" fill="${c}"/><rect x="-15" y="-9" width="30" height="7" rx="3" fill="rgba(255,255,255,.45)"/><path d="M-8 9 V-9 M0 9 V-9 M8 9 V-9" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/></svg></button>`; }).join('')}
    </div>
    <p class="xfort" role="status">${xMsg ? `<span aria-hidden="true">${xMsg.i}</span> ${xMsg.b ? `<b>${esc(xMsg.b)}:</b> ` : ''}${esc(xMsg.t)}` : ''}</p>
    <p class="xp-note">Az égősor a csapat haladását mutatja: a ${nb} égő a csapat összes kitöltési lépését jelképezi, most <b>${lit} világít</b> (${got} / ${tot} lépés kész). ${mine ? 'A gyertyák égnek, mert neked már nincs teendőd.' : TR.lit ? 'A gyertyákat most te gyújtottad meg; maguktól akkor égnek, ha a kitöltésed kész.' : 'A gyertyák akkor gyulladnak meg, ha a kitöltésed kész, vagy ha meglököd az asztalon álló gyertyát.'}</p>
    ${XON() ? `<p class="xp-note"><span aria-hidden="true">🏷️</span> <b>${SUM.wishes || 0} kívánság</b> lóg a fán 2027-re. ${S.wishShown || S.phase === 'utana' ? 'Lejjebb el is olvashatod őket.' : 'A zárásnál olvassuk fel őket.'}</p>` : ''}
    <div class="xp-tools"><button class="btn small" type="button" data-act="who" aria-pressed="${TR.who ? 'true' : 'false'}">Ki hozza az ajándékot? <b>${TR.who ? 'a Télapó' : 'a Jézuska'}</b></button><button class="btn small" type="button" data-act="sound" aria-pressed="${SND.on ? 'true' : 'false'}" title="Csengők és zörejek a fához és a faluhoz"><span aria-hidden="true">🔔</span> Hangok: ${SND.on ? 'be' : 'ki'}</button>
      ${left < SZCPOS.length ? `<span class="chip line">${left} szaloncukor maradt</span>` : ''}<button class="btn small" type="button" data-act="treereset">A fa alaphelyzetbe</button></div>
    <p class="xp-fine">${ev.length ? `Bújós manó: ${ev.length} napon megtalálva.` : 'Valahol a fa körül bújik egy manó. Minden nap máshol.'} Amit a fával csinálsz, csak nálad látszik.</p></section>`; };
const xduo = () => { const a = xcal(), b = xtree(); return a || b ? `<div class="xduo">${a}${b}</div>` : ''; };
/* a díszek meglökése és húzása: csillapított inga, a kirajzolástól függetlenül (újrarajzoláskor a díszek nyugalomba kerülnek) */
(() => { const st = new WeakMap(), live = new Set(); let raf = 0, cur = null;
  const tick = () => { raf = 0; live.forEach(el => { const s = st.get(el); if (!s || !el.isConnected) return live.delete(el);
      if (!s.drag) { s.v += -s.a * .05; s.v *= .962; s.a += s.v; if (Math.abs(s.a) < .2 && Math.abs(s.v) < .2) { s.a = 0; live.delete(el); } }
      el.style.transform = `translate(-50%, -50%) rotate(${s.a.toFixed(2)}deg)`; }); if (live.size) raf = requestAnimationFrame(tick); };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  document.addEventListener('pointerdown', ev => { const el = ev.target.closest && ev.target.closest('.orn'); if (!el) return; const s = st.get(el) || {a:0, v:0}; st.set(el, s); s.drag = true; s.moved = false; s.x = ev.clientX; s.y = ev.clientY; cur = el; el.classList.add('dragging'); try { el.setPointerCapture(ev.pointerId); } catch (e) {} });
  document.addEventListener('pointermove', ev => { if (!cur) return; const s = st.get(cur); if (!s || !s.drag) return; if (Math.abs(ev.clientX - s.x) + Math.abs(ev.clientY - s.y) > 6) s.moved = true; if (!s.moved) return;
    const r = cur.parentElement.getBoundingClientRect(), cx = r.left + parseFloat(cur.style.left) / 100 * r.width, top = r.top + parseFloat(cur.style.top) / 100 * r.height - cur.offsetHeight / 2 - 14;
    s.a = Math.max(-75, Math.min(75, Math.atan2(ev.clientX - cx, ev.clientY - top) * -180 / Math.PI)); s.v = 0; live.add(cur); go(); });
  const up = () => { if (!cur) return; const s = st.get(cur); cur.classList.remove('dragging'); if (s) { s.drag = false; if (!s.moved) { s.v = (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 4); SND.pop(); } live.add(cur); go(); } cur = null; };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
})();

/* példák a kitöltés mezőibe */
const WPH = ['pl. saját AI-ügynök a heti riporthoz', 'pl. egy MVP végigvitele az ötlettől a pilotig', 'pl. játékoskutatás a 18–25 évesek körében', 'pl. negyedéves CoLab Műhely a szakterületekkel', 'pl. KPI-szótár és élő dashboard'];
const VPH = ['pl. Ha egy témát az elejétől a végéig én vittem.', 'pl. Ha a szakterületek maguktól keresnek meg minket az ötleteikkel.', 'pl. Ha természetes lesz, hogy egy új ötletet hetek alatt kipróbálunk.'];
const FOCUS = ['Egyéb','Mandátum és MVP-gyár','Intelligencia-réteg','Élményökoszisztéma','Mérhetőség és governance','Szervezeti beágyazódás'];
const FSHORT = ['Egyéb','1 · MVP-gyár','2 · Intelligencia','3 · Élmény','4 · Mérhetőség','5 · Beágyazódás'];
/* A fókuszok rövid magyarázata a kitöltéshez (forrás: a 2027-es oldal). [mit jelent, 2026-os példák, 2027-es példák] */
const FHELP = [
  ['Ami egyik fókuszba sem illik: napi működés, eseti kérések, adminisztráció. Ha bizonytalan vagy, inkább a legközelebbi fókuszt válaszd.', 'osztályszintű adminisztráció, eseti vezetői kérés, beszerzési ügyintézés', 'olyan ötlet, amely egyik fókuszhoz sem köthető'],
  ['A feltétel: kimondjuk, mit építhet az osztály önállóan, és mikor lép be az INI. Saját út az ötlettől a működő MVP-ig az Innovációs Zónában.', 'prototípus vagy MVP építése, az MVP-folyamat kidolgozása, egyeztetés az INI-vel vagy a BI-val a keretekről', 'egy MVP végigvitele pilotig, zónaszabályzat megírása, startup-pilot előre rögzített sikerfeltétellel'],
  ['Korai jelzés a vezetésnek: piaci, iparági és belső adatok egy helyen, hogy a döntések adatra épüljenek.', 'Diskurzusradar, Telekom mobilitási pilot, Market Intelligence platform, iparági trendfigyelés', 'havi vezetői MI-briefing, Telekom-pilot GO/NO-GO, Diskurzusradar szakterületi nézetek'],
  ['Fiatal felnőttek és az erős középréteg bevonzása és megtartása. Két zászlóshajó: az InnoPUB (élő) és az Élményapp (digitális).', 'InnoPUB előkészítése, Élményapp-koncepció, kutatás a nem játszó rétegről, partnerségek', 'InnoPUB nyitás és programok, Élményapp RFI és RFP, felelős játék (safe play) réteg, közönség által választott jó ügy'],
  ['A bizonyíték: számokkal igazoljuk, mit hoznak az MVP-k és az ötletek. KPI-k, értékelőrendszer, dashboard, ötlettár-átfutás.', 'ötlettár-audit, innovációs érettségfelmérés, riportok és kimutatások, értékelési szempontok', 'KPI-szótár, élő dashboard egy adatforrásból, az ötletek átfutási idejének rövidítése'],
  ['A hordozó: így jut el az innováció a szakterületekhez és a kollégákhoz. Események, platform és belső AI-képesség.', 'CoLab Műhely, InnoChallenge, InnovationHUB platform, AI Sandbox, belső képzés vagy előadás', 'negyedéves CoLab Műhely, az InnovationHUB platform élesítése, AI-közösség, InnoChallenge-forduló']
];
let fhOpen = false;   /* csukva indul, hogy a beviteli mezők ne csússzanak messze le; aki kinyitja, annál nyitva marad */
const focusHelp = yr => `<details class="fhelp" id="fhelp"${fhOpen ? ' open' : ''}><summary>Mi az öt fókusz? Rövid leírás és példák</summary>
  <p class="fh-lead">${yr === 26 ? 'Minden tételnél azt a fókuszt válaszd, amelyhez a munka leginkább tartozott.' : 'Minden sornál azt a fókuszt válaszd, amelyet a dolog leginkább előrevisz.'} A példák csak támpontok; ha valami kettőhöz is illik, a fontosabbat jelöld.</p>
  <div class="fh-grid">${[1, 2, 3, 4, 5, 0].map(f => `<div class="fh" data-l="${f || ''}"><b>${f ? f + ' · ' : ''}${esc(FOCUS[f])}</b><span>${esc(FHELP[f][0])}</span><small><i>Például${yr === 26 ? ' 2026-ból' : ' 2027-re'}:</i> ${esc(FHELP[f][yr === 26 ? 1 : 2])}</small></div>`).join('')}</div></details>`;
const QS = ['Q1','Q2','Q3','Q4','Egész év'];
/* Ajánlások az 1. kérdés „Tétel” mezőjéhez: gépelés közben a böngésző felkínálja őket. [szöveg, fókusz] – szabadon bővíthető. */
const SUGG = [['MVP-folyamat kidolgozása',1],['Journey MVP',1],['Tudásforrás',1],['TMPBOT',1],['KI BEO készítés',1],['INI fejlesztési keretrendszer átgondolása - MVP 1.0.',1],
  ['Diskurzusradar',2],['Market Intelligence platform',2],['Telekom mobilitási pilot',2],['FutureWatch trendfigyelő',2],['Álláspiaci helyzetkép',2],['HR-díjtérkép',2],['Oddsfigyelő kísérlet',2],
  ['InnoPUB előkészítése',3],['Élményapp prototípus',3],['Tudtad-e aloldal',3],['Láthatatlan réteg kutatás',3],
  ['KPI-szótár',4],['Ötlettár-elemzés',4],['Innovációs érettségfelmérés vállalati szinten',4],['Innovációs érettségfelmérés IG-n belül',4],['2027-es innovációs terv',4],
  ['CoLab Műhely szervezése',5],['InnoChallenge lebonyolítása',5],['EFOTT',5],['Egyetemi kapcsolati rendszer',5],['Külsős innovatív cégek',5],['HR projektek/kezdeményezések',5],['InnovationHUB platform',5],['AI Sandbox',5],['FDJ-tudáscsere',5],['GZ heti meeting',5],['Digital Human',5],['Innolab FL',5],['Igazgatósági eredménybemutató',5],['Stratégiai anyagok gyártása',5],['Hackathon',5],['HÖOK',5],
  ['Reputációs munkacsoport',0],['Láthatatlan réteg',0]];
const SEALS = [
  {id:1,name:'Mivel foglalkoztam',view:'ev-fal',t:'10:20'},{id:2,name:'Kedvencek',view:'kitalalod',t:'11:35'},
  {id:3,name:'Közös siker',view:'kozos-siker',t:'11:50'},{id:4,name:'Köszönetek',view:'koszonetfal',t:'12:15'},
  {id:5,name:'Vízió',view:'cimlap',t:'14:00'},{id:6,name:'Öt dolog 2027-re',view:'fokuszterkep',t:'14:15'},
  {id:7,name:'IT-akadályok',view:'keres-lap',t:'14:30'}];
const VIEWS = [
  {id:'kezdolap',n:'Kezdőlap'},{id:'kitoltes',n:'Kitöltés'},{id:'egy-szo',n:'Egy szó',day:1},
  {id:'ev-fal',n:'Év-fal',seal:1},{id:'kitalalod',n:'Kitalálod',seal:2},{id:'kozos-siker',n:'Közös siker',seal:3},
  {id:'koszonetfal',n:'Köszönet',seal:4},{id:'cimlap',n:'Címlap',seal:5},{id:'fokuszterkep',n:'Fókuszok',seal:6},
  {id:'keres-lap',n:'Kérés-lap',seal:7},{id:'piacter',n:'Piactér',day:1},{id:'level',n:'Levél',day:1},
  {id:'osszefoglalo',n:'Összefoglaló',sum:1},{id:'hazigazda',n:'Házigazda',host:1}];
const PHASES = [['kitoltes','Kitöltés'],['lezarva','Lezárva'],['nap','A nap'],['utana','Utána']];
const AGENDA = [
  {t:'10:00–10:20',n:'Nyitás és keretek',min:20,cue:'„Egy szóval: milyen volt a 2026-od?”',seals:[],go:'egy-szo',s:['Körbe: mindenki mond és beír egy szót, te utoljára','A nap négy eredménye: délelőtt 2026, délután 2027','Három szabály: eszköz csak a webapphoz, ami személyes, itt marad, parkoló','Időgazda, jegyző, három asztalgazda bemutatása']},
  {t:'10:20–11:20',n:'1. Az évünk: 2026 idővonala',min:60,cue:'„Amit látni fogtok, azt ti írtátok, senki nem látta előre.”',seals:[1],s:['1. pecsét feltörése','15 perc csendes olvasás, mindenki jelölőket tesz le','Három kiscsoport (3-3-3 fő), három kérdés, 20 perc; te körbejársz','Közös olvasat: három „továbbvisszük”, három „elengedjük”']},
  {t:'11:20–11:35',n:'Szünet',min:15,cue:'',seals:[],s:[]},
  {t:'11:35–12:15',n:'2. Kedvencek és a közös siker',min:40,cue:'„Mutatok egy kedvenc feladatot név nélkül. Tippeljetek, kié.”',seals:[2,3],s:['2. pecsét: Kitalálod, kié? Három kör tipp és leleplezés','3. pecsét: az azonos sikerek összevonása','Szavazás indítása (fejenként 3 pont, rejtve), majd lezárása','„2026 három mondatban” párokban, a közös változat rögzítése']},
  {t:'12:15–12:45',n:'3. Köszönetkör',min:30,cue:'„Akinek a borítékja nyílik, csak hallgat, és a végén annyit mond: köszönöm.”',seals:[4],s:['Elmondod a szabályt, 4. pecsét','Borítékok egyenként; te a sor közepén kerülj sorra','Fejenként 3 perc, az időgazda szól']},
  {t:'12:45–14:00',n:'Ebéd és páros séta',min:75,cue:'13:45: „Mi az az egy dolog, amit 2027-ben biztosan másképp csinálnál?”',seals:[],s:['13:45: a sorsolt párok és a séta kérdésének kihirdetése']},
  {t:'14:00–14:25',n:'4. 2027 decembere',min:25,cue:'„Képzeljétek el, hogy 2027 decembere van, és elégedettek vagyunk.”',seals:[5,6],s:['5. pecsét: mindenki felolvassa a mondatait','Az öt fókusz felidézése, mindegyik egy mondatban','6. pecsét: hol torlódunk, és hol nincs senki?']},
  {t:'14:25–16:10',n:'5. Fő műhely: Innovációs Zóna',min:105,cue:'„Mit kérnél pontosan, kitől, mikorra?”',seals:[7],s:['Keretezés: tények egy dián, 7. pecsét, a jó kérés szabálya','Három asztal, két kör (2×20 perc); asztalonként top 3 kártya','Szünet; a három szerepjátékos megkapja a szerepkártyáját','Vörös csapat: te adod elő, hárman támadnak, 5 perc javítás','Véglegesítés: 5 kérés, 5 vállalás, 3 nyitott döntés, két gazda']},
  {t:'16:10–16:20',n:'Szünet',min:10,cue:'',seals:[],s:[]},
  {t:'16:20–17:20',n:'6. Fókuszgazdák',min:60,cue:'„Egy vezetném, egy társ, egy szurkoló zsetonotok van. Mindenki egyszerre teszi le.”',seals:[],go:'piacter',s:['Három zseton, 3 perc csend; a zsetonok a felfedésig rejtve maradnak','Felfedés: hol nincs vezető, hol van több?','Fókuszkártya: gazda és társ párban, 20 perc','90 másodperces bemutatók kulcspontonként']},
  {t:'17:20–17:50',n:'7. Zárás',min:30,cue:'„Írjatok egy rövid levelet a 2027 decemberi önmagatoknak.”',seals:[],go:'level',s:['Levél a jövőbe, 10 perc; te is írsz','Ki, mit, mikorra; a parkoló tételei gazdát kapnak','Egy szó 2027-re; te zárod a kört']}];
const POINTS = [
  {n:'1. Mandátum és MVP-gyár',l:1},{n:'IT-csomag',l:0},{n:'2. Intelligencia-réteg',l:2},
  {n:'3. Élményökoszisztéma',l:3},{n:'4. Mérhetőség és governance',l:4},{n:'5. Szervezeti beágyazódás',l:5}];
const TABLES = [
  {k:'A',n:'A Zóna',q:'Pontosan milyen környezetet, eszközt és adatot kérünk?',h:['Dedikált, védett környezet, ahol az IO önállóan épít és futtat MVP-t','Jóváhagyott AI-eszközök a céges munkaállomáson','Belső hely, ahol a kollégák elérik a kész MVP-ket','Nevesített IT-kapcsolattartó és vállalt átfutási idő a jegyeinkre']},
  {k:'B',n:'A határvonal',q:'Hol ér véget az IO dolga, és hol kezdődik az INI-é?',h:['Az IO viszi: probléma, prototípus, korlátozott pilot, bizonyíték','Az INI viszi: éles rendszer, integráció, üzemeltetés, skálázás','Átadási kapu előre rögzített feltételekkel','Az IO nem ír éles rendszerbe, és nem üzemeltet tartósan']},
  {k:'C',n:'A szabályok',q:'Milyen szabály kell, hogy ez védhető legyen?',h:['Zónaszabályzat: ki, mit, meddig futtathat','Mátrix: melyik adatosztály melyik eszközbe mehet, milyen formában','MVP-nyilvántartás gazdával, adatkörrel és lejárati dátummal','Naplózás, incidensrend, leállítási jog a BI-nál']}];
const ROLES = [['IT igazgató','Ki üzemelteti? Mennyi IT-kapacitást visz el? Ki fizeti? Mi lesz, ha árnyék-IT lesz belőle?'],['Biztonsági igazgató','Milyen adat kerül be? Ki felel, ha kiszivárog? Hogyan látom, mi fut a zónában?'],['INI-fejlesztési vezető','Milyen minőségben kapom meg az MVP-t? Miért vegyem át, amit nem mi írtunk? Illeszkedik az architektúrába?']];
const FATES = [['ans','megválaszoljuk'],['com','vállalás lesz belőle'],['dec','nyitott döntés']];
const FCF = [['how','Hol és hogyan erősítjük'],['first','Az első lépés 2027. március 31-ig'],['sign','A siker jele 2027 végén'],['need','Mire van szükségem, és kitől'],['not','Mit nem csinálunk']];
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isHost = () => S.role === 'hazigazda';
const view = () => { const h = location.hash.slice(1); return VIEWS.find(v => v.id === h) || VIEWS[0]; };
const sealOpen = n => S.phase === 'utana' || S.seals[n-1].open;
const dayOn = () => S.phase === 'nap' || S.phase === 'utana';
const viewOpen = v => v.seal ? sealOpen(v.seal) : v.day ? dayOn() : v.sum ? (S.phase === 'utana' || (isHost() && S.phase === 'nap')) : true;
const canFill = () => FILLS(S.me) && (S.phase === 'kitoltes' || S.reopen[S.me]);
const dis = on => on ? '' : ' disabled';
const opt = (arr, cur) => arr.map((o, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(o)}</option>`).join('');
const byId = (k, id) => S[k].find(x => x.id === id);
const uid = p => p + Date.now().toString(36) + Math.floor(Math.random()*99);
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2100); }
function copy(text, ok) { try { navigator.clipboard.writeText(text).then(() => toast(ok), () => toast('A másolás nem sikerült. Jelöld ki a szöveget, és másold ki kézzel.')); } catch (e) { toast('A másolás nem sikerült. Jelöld ki a szöveget, és másold ki kézzel.'); } }
/* ---- ünnepi mód: hóesés és konfetti egy vásznon. A színeket a téma CSS-változóiból olvassa; csökkentett mozgásnál nem fut. ---- */
const FX = (() => {
  const cv = $('#snow'), cx = cv && cv.getContext ? cv.getContext('2d') : null, root = document.documentElement;
  let on = false, flakes = [], bits = [], raf = 0, last = 0, W = 0, H = 0;
  const css = v => getComputedStyle(root).getPropertyValue(v).trim();
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; root.classList.remove('fxon'); if (cx) cx.clearRect(0, 0, W, H); };
  function frame(t) {
    raf = requestAnimationFrame(frame); if (t - last < 33) return; const dt = Math.min(60, t - last) / 16; last = t;
    cx.clearRect(0, 0, W, H);
    if (on) { cx.fillStyle = css('--fg'); flakes.forEach(f => { f.y += f.v * dt; f.x += Math.sin((f.y + f.p) / 40) * .5 * dt; if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; } cx.globalAlpha = f.a; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.3); cx.fill(); }); }
    bits = bits.filter(b => b.y < H + 20 && b.life > 0);
    bits.forEach(b => { b.vy += .12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.life -= dt; cx.globalAlpha = Math.min(1, b.life / 30); cx.fillStyle = b.c; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.rot); cx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); cx.restore(); });
    cx.globalAlpha = 1;
    if (!on && !bits.length) stop();
  }
  const run = () => { if (!cx || RM) return false; if (!raf) { size(); root.classList.add('fxon'); raf = requestAnimationFrame(frame); } return true; };
  window.addEventListener('resize', () => { if (raf) size(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (on || bits.length) run(); });
  return {
    get on() { return on; },
    set(v) { on = !!v; root.classList.toggle('xmas', on); const b = $('#xmasbtn'); if (b) b.setAttribute('aria-pressed', on); try { localStorage.setItem('ik-xmas', on ? '1' : '0'); } catch (e) {}
      if (on && run()) flakes = Array.from({length:Math.min(90, Math.round(innerWidth / 14))}, () => ({x:Math.random() * innerWidth, y:Math.random() * innerHeight, r:1 + Math.random() * 2.2, v:.5 + Math.random() * 1.1, a:.1 + Math.random() * .22, p:Math.random() * 300})); },
    burst(n) { if (!on || !run()) return; const cols = ['--c1', '--c2', '--c3', '--c4', '--c5', '--accent'].map(css).filter(Boolean);
      for (let i = 0; i < (n || 120); i++) bits.push({x:W / 2 + (Math.random() - .5) * W * .5, y:H * .28, vx:(Math.random() - .5) * 11, vy:-3 - Math.random() * 8, w:6 + Math.random() * 6, h:3 + Math.random() * 5, rot:Math.random() * 6, vr:(Math.random() - .5) * .4, life:150 + Math.random() * 60, c:cols[i % cols.length]}); }
  };
})();
let askFn = null, lastSig = null, askSig = null;
const sigOf = b => '[data-act="' + b.dataset.act + '"]' + ['v','id','k','t','p'].map(k => b.dataset[k] != null ? '[data-' + k + '="' + b.dataset[k] + '"]' : '').join('');
const refocus = s => { const n = s && $(s); if (n && !n.disabled) n.focus({preventScroll:true}); };
function ask(msg, label, fn) { askFn = fn; askSig = lastSig; const m = $('#modal'); m.innerHTML = `<div><p class="big" id="modalt" style="font-size:1.25rem">${esc(msg)}</p><div class="row sp"><button class="btn" data-modal="no">Mégse</button><button class="btn primary" data-modal="yes">${esc(label)}</button></div></div>`; m.classList.add('on'); $('[data-modal=yes]', m).focus(); }
function closeAsk(yes) { $('#modal').classList.remove('on'); const f = askFn; askFn = null; if (yes && f) { f(); render(); } refocus(askSig); }

/* ---- kitöltés állapota: hét lépés ---- */
/* kedvencnek az számít, aminek neve és indoklása is van: csak ebből lesz Kitalálod-kör */
const favOk = e => e.fav && e.text.trim() && e.why.trim();
function stepDone(p) {
  if (MINI(p)) return [S.wishes.filter(w => w.who === p && w.text.trim()).length === 5, !!(S.mini[p].grow.trim() && S.mini[p].expect.trim())];
  return [S.entries.some(e => e.who === p && e.text.trim()), S.entries.some(e => e.who === p && favOk(e)),
    S.succ.some(s => s.who === p && s.text.trim()), S.kudos.filter(k => k.from === p && PRE(k.to) && k.text.trim()).length >= NPRE() - 1,   /* az új kollégának írt üdvözlés nem kötelező */
    S.wishes.filter(w => w.who === p && w.text.trim()).length === 5,
    S.visions.filter(v => v.who === p && v.level < 2 && v.text.trim()).length === 2,
    S.noBlock[p] || S.blockers.some(b => b.who === p && b.want.trim())];
}
/* a sajátomat helyben számolom, a többiekét a szerver adja darabszámként (tartalmat nem látok) */
const doneCount = p => p === S.me ? stepDone(p).filter(Boolean).length : ((SUM.done || {})[pid(p)] || 0);
const korder = p => (SUM.korder || {})[pid(p)] || [];   /* kitől vár üzenet a borítékban, sorrendben */
const kudosFor = p => S.kudos.filter(k => k.to === p && k.text.trim());

/* ---- keret: vonal-menü, prototípus-vezérlő ---- */
function chrome() {
  const cur = view();
  document.documentElement.classList.toggle('stage', !!S.ui.stage);
  $('#stagebtn').setAttribute('aria-pressed', !!S.ui.stage);
  $('#nav').innerHTML = VIEWS.filter(v => (!v.host || isHost()) && (!v.sum || viewOpen(v))).map(v => {
    const o = viewOpen(v), s = v.seal;
    return `<a class="stn${s ? ' sl' + (s === 1 ? ' sl-a' : s === 7 ? ' sl-z' : '') : ' pl'}${o ? ' op' : ' lk'}${v.host ? ' host' : ''}" data-l="${s ? (s-1)%5+1 : ''}" href="#${v.id}"${v.id === cur.id ? ' aria-current="true"' : ''} title="${esc(v.n)}${o ? '' : ' (zárva)'}"><i>${s || ''}</i><span>${esc(v.n)}${o ? '' : '<span class="sr"> (zárva)</span>'}</span></a>`; }).join('');
  $('#who').innerHTML = DEMO ? `<label class="row" style="gap:6px;font-size:.8rem;font-weight:700;flex-wrap:nowrap" for="me"><span class="lbl">Szereplő</span> <select id="me">${opt(P, S.me)}</select></label>` : `<span class="chip line">${av(S.me, 's')}${esc(P[S.me])}${isHost() ? ' · házigazda' : ''}</span><button class="btn small" data-act="leave" title="Közös vagy kölcsön gépen használd: ezután csak a személyes linkeddel lehet újra belépni">Kilépés</button>`;
  $('#proto').innerHTML = !DEMO ? '' : `<span class="chip prop">demó · mintaadat</span><b>Fázis:</b>` +
    PHASES.map(p => `<button class="btn small" data-act="dphase" data-v="${p[0]}" aria-pressed="${S.phase === p[0]}">${p[1]}</button>`).join('') +
    `<span class="mut">A házigazda: Stefanie. Szereplőt a fejlécben váltasz.</span><button class="btn small" data-act="reset" style="margin-left:auto">Mintaadatok visszaállítása</button>`;
  $('#proto').hidden = !DEMO;
}
const head = (h, p, extra) => `<div class="vh"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${extra || ''}</div>`;
/* ---- viaszpecsét: zárt, hamarosan nyílik (a nyitás előtti 10 percben), feltört. Csak a pecsét állapotából és a menetrend időpontjából rajzol. ---- */
const sealAt = s => { const [h, m] = s.t.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
const sealMin = s => Math.ceil((sealAt(s) - Date.now()) / 60000);   /* hány perc múlva nyílik a menetrend szerint (csak a napon van értelme) */
const sealState = s => sealOpen(s.id) ? 'open' : S.phase === 'nap' && sealMin(s) <= 10 ? 'soon' : 'closed';
const sealText = s => { if (sealOpen(s.id)) return 'feltörve · megnyitható'; if (S.phase !== 'nap') return 'zárva · nyílik ' + s.t + '-kor'; const m = sealMin(s);
  return 'nyílik ' + s.t + '-kor · ' + (m > 60 ? 'még ' + Math.floor(m / 60) + ' óra ' + (m % 60) + ' perc' : m > 0 ? 'még ' + m + ' perc' : 'a házigazda bármikor feltörheti'); };
const wax = (n, st, cls) => `<span class="wax w${n || 0} ${st}${cls ? ' ' + cls : ''}" aria-hidden="true"><i class="h1"></i><i class="h2"></i><b>${st === 'open' ? '' : n || '·'}</b></span>`;
/* a zárt nézetek saját szövege és a leendő elrendezés tartalom nélküli váza (g: a váz fajtája) */
const LOCKS = {
  'egy-szo': ['Egy szó', 'Itt gyűlnek majd a szavak: mindenki egyetlen szóval mondja el, milyen volt a 2026-ja.', 'cloud'],
  'ev-fal': ['Év-fal', 'Itt áll majd össze, ki mivel töltötte az évet: negyedévenként, fókuszonként, egyetlen falon.', 'wall'],
  'kitalalod': ['Kitalálod, kié?', 'Név nélküli kedvenc feladatok jönnek, és tippelünk, kié lehet. Utána leleplezés.', 'cards'],
  'kozos-siker': ['Közös siker', 'Az osztály nagy közös sikerei egy listán, fejenként három ponttal szavazunk róluk.', 'bars'],
  'koszonetfal': ['Köszönet', 'Mindenkit vár egy boríték. Egyenként nyitjuk ki, és akié, az csak hallgat.', 'env'],
  'cimlap': ['Címlap', '2027 decemberének címlapja: mit írnak majd rólunk, ha jól sikerül az év.', 'sheet'],
  'fokuszterkep': ['Fókuszok', 'Kiderül, hol torlódunk 2027-ben, és melyik fókuszra nem jelentkezett senki.', 'wall'],
  'keres-lap': ['Kérés-lap', 'Az IT-akadályokból közösen írunk pontos kéréseket: mit, kitől, mikorra.', 'bars'],
  'piacter': ['Piactér', 'Három zseton fejenként: mit vezetnél, hol lennél társ, kinek szurkolsz. Egyszerre fedjük fel.', 'cards'],
  'level': ['Levél', 'Levelet írsz a 2027 decemberi önmagadnak. Lepecsételed, és egy évig csak te nyithatod ki.', 'sheet'],
  'osszefoglalo': ['Összefoglaló', 'A nap végén itt áll össze minden egy nyomtatható lapon: döntések, gazdák, határidők.', 'sheet']};
const ghost = g => `<div class="ghost g-${g}" aria-hidden="true">${Array.from({length:{wall:16, cards:3, bars:6, env:10, cloud:14, sheet:7}[g] || 6}, () => '<i></i>').join('')}</div>`;
function locked(v) {
  const s = v.seal ? SEALS[v.seal-1] : null;
  const L = LOCKS[v.id] || [v.n, '', 'sheet'];
  return `<div class="lockwrap">${ghost(L[2])}<div class="lock">${wax(s ? s.id : 0, s ? sealState(s) : 'closed', 'lg')}<h1 class="lk-name">${esc(L[0])}</h1><p class="lk-what">${esc(L[1])}</p>
    <div class="big">${s ? `${['Az','A','A','A','Az','A','A'][s.id-1]} ${s.id}. pecsét még zárva van` : v.sum ? 'Az összefoglaló a nap végén készül el' : 'Ez a nézet a napon nyílik meg'}</div><p class="lk-when">${s ? `<b data-wst="${s.id}">${sealText(s)}</b>. Addig senki nem látja a többiek válaszait.` : v.sum ? 'A házigazda a nap zárásakor teszi közzé.' : 'A napi nézetek a nap reggelén válnak elérhetővé.'}</p>${isHost() && s ? `<a class="btn primary" href="#hazigazda">Házigazda-nézet</a>` : (DEMO ? `<span class="chip line hostonly">Demóban: Fázis „A nap”, szereplő: Stefanie, majd pecsét feltörése a Házigazda nézetben</span>` : '')}</div></div>`;
}

/* ---- nézetek ---- */
const R = {};
/* ---- sorsoló: csoportok és szerepek a naphoz (a házigazda sorsol, mindenki látja) ---- */
const DRAWS = [
  {k:'trio', n:'Triók az 1. blokkhoz', d:'Mintázatkeresés hármasban'},
  {k:'pair', n:'Párok a sétához', d:'Ebéd után, 13:45'},
  {k:'tab', n:'Asztalok a fő műhelyhez', d:'World Café, az asztalgazda a 2. körben is marad'},
  {k:'red', n:'Vörös csapat', d:'Ők támadják meg a csomagot'}];
const RED = ['IT igazgató','Biztonsági igazgató','INI-fejlesztési vezető'];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function split(ids, k) { const g = Array.from({length:k}, () => []); ids.forEach((x, i) => g[i % k].push(x)); return g; }   /* k csoport, a létszám legfeljebb eggyel tér el */
function makeDraw(kind) {
  const all = shuffle(P.map((_, i) => i).filter(i => !GUEST(i))), host = P.findIndex((_, i) => PEOPLE[i].is_host), rest = all.filter(i => i !== host);
  if (kind === 'pair') return split(all, Math.max(1, Math.floor(all.length / 2))).map(g => g.map(pid));
  if (kind === 'red') return rest.slice(0, 3).map(i => [pid(i)]);
  const g = split(all, Math.min(3, all.length));
  if (kind === 'tab') g.forEach(x => { if (x[0] === host && x.length > 1) x.push(x.shift()); });   /* a házigazda nem asztalgazda: ő járja az asztalokat */
  return g.map(x => x.map(pid));
}
function drawBox(ctl) {
  const any = DRAWS.some(x => S.draw[x.k]);
  if (!ctl && !any) return '';
  return `<div class="frame" id="draws"><div class="bar"><h2 class="eyebrow">Sorsolás</h2>${ctl ? '<span class="chip line">az eredményt mindenki látja a kezdőlapon</span>' : ''}</div>
    <div class="cols" style="--n:4;margin-top:12px">${DRAWS.map(x => { const g = S.draw[x.k];
      return `<div class="col"><div class="colh">${esc(x.n)}<small>${esc(x.d)}</small></div>
        ${g ? g.map((m, gi) => { const mine = m.includes(pid(S.me)); return `<div class="it" data-l="${gi % 5 + 1}"><small>${x.k === 'red' ? esc(RED[gi]) : x.k === 'tab' ? 'ABC'[gi] + ' asztal' : (gi + 1) + '.'}${mine ? ' · <b>te itt vagy</b>' : ''}</small><b>${m.map((id, mi) => esc(P[ix(id)] || '?') + (x.k === 'tab' && mi === 0 ? ' (asztalgazda)' : '')).join(', ')}</b></div>`; }).join('') : '<small class="mut">Még nincs kisorsolva.</small>'}
        ${ctl ? `<button class="btn small" data-act="draw" data-v="${x.k}">${g ? 'Újrasorsolás' : 'Sorsolás'}</button>` : ''}</div>`; }).join('')}</div></div>`;
}

/* ---- „A te 2026-od”: személyes összegzés a kezdőlapon, az 1. pecsét feltörése után (csak már megnyílt adatokból számol) ---- */
function myYear() {
  const me = S.me; if (!PRE(me) || !sealOpen(1)) return '';
  const own = S.entries.filter(e => e.who === me && e.text.trim()), inv = S.entries.filter(e => e.text.trim() && (e.who === me || e.with.includes(me)));
  if (!inv.length) return '';
  const w = {}; inv.forEach(e => [e.who].concat(e.with).forEach(o => { if (o !== me) w[o] = (w[o] || 0) + 1; }));
  const mates = Object.keys(w).map(Number).sort((a, b) => w[b] - w[a] || a - b), top = mates.filter(o => w[o] === w[mates[0]]).slice(0, 3);
  const fc = FOCUS.map((_, f) => inv.filter(e => e.focus === f).length), fmax = Math.max(...fc), ftop = [1, 2, 3, 4, 5, 0].filter(f => fc[f] === fmax).slice(0, 2);
  const mk = [0, 1, 2].map(i => own.reduce((n, e) => n + e.mk[i].length, 0)), mks = mk[0] + mk[1] + mk[2];
  const best = own.map(e => ({e, n:e.mk[0].length + e.mk[1].length + e.mk[2].length})).sort((a, b) => b.n - a.n)[0];
  const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' és ' + a[a.length - 1] : a[0];
  const line = top.length ? `A legtöbbet ${list(top.map(o => esc(P[o])))} mellett dolgoztál (${w[top[0]]} közös tétel).` : 'Idén főleg önállóan vitted a témáidat.';
  return `<div class="band myyear" id="myyear"><div><h2 class="eyebrow">${av(me)}A te 2026-od, ${esc(P[me])}</h2>
      <p>${inv.length} tételben voltál benne, ${mates.length ? mates.length + ' kollégával együtt' : 'önállóan'}. ${ftop.length > 1 ? 'A két legerősebb fókuszod' : 'A legerősebb fókuszod'}: ${ftop.map(f => esc(FOCUS[f])).join(', valamint ')}.</p>
      <div class="mut2">${line}${best && best.n ? ` A legtöbb jelölést ez kapta: „${esc(best.e.text)}” (${best.n}).` : ''}</div>
      <div class="bars in my" aria-label="Tételeid fókuszonként">${[1, 2, 3, 4, 5, 0].filter(f => fc[f]).map(f => `<div data-l="${f || ''}"><span>${esc(FSHORT[f])}</span><i style="--v:${(fc[f] / fmax * 100).toFixed(0)}%"></i><b>${fc[f]}</b></div>`).join('')}</div></div>
    <div class="stats"><div><b>${inv.length}</b><span>tétel</span></div><div><b>${mates.length}</b><span>kolléga, akivel dolgoztál</span></div><div><b>${mks}</b><span>jelölés a munkáidon${mks ? ` · ${mk[1]} „büszke vagyok rád”` : ''}</span></div></div></div>`;
}

R.kezdolap = () => {
  const txt = {kitoltes:'A kitöltés nyitva van. Mindenki csak a saját válaszait látja, a házigazda is.', lezarva:'A kitöltés lezárult. A tartalom a napon, pecsétenként nyílik meg.', nap:'Ma van a nap. A házigazda blokkonként töri fel a pecséteket.', utana:'A nap véget ért. Minden pecsét nyitva, a levelek 2027 decemberéig zárva maradnak.'}[S.phase];
  const n = doneCount(S.me), nst = NST(S.me), a = AGENDA[S.block], nextSeal = SEALS.find(s => !sealOpen(s.id));
  return xhero() + head('Előre megírjuk. <em>Együtt nyitjuk ki.</em>', txt).replace('class="vh"', 'class="vh home"') +
    (S.phase === 'kitoltes' ? `<ol class="how"><li data-l="1"><b>Kitöltöd egyedül</b><span>Hét kérdés, kb. 45–60 perc. Senki nem látja, amit írsz.</span></li><li data-l="3"><b>Lezárjuk</b><span>A nap előtti estén a kitöltés lezárul, a válaszok pecsét alá kerülnek.</span></li><li data-l="5"><b>Együtt nyitjuk ki</b><span>A napon a házigazda blokkonként töri fel a hét pecsétet.</span></li></ol>` : '') +
    (S.phase === 'nap' ? `<div class="now"><h2 class="eyebrow">Most zajlik · ${a.t}</h2><div class="big">${esc(a.n)}</div><div class="row">${a.seals.filter(sealOpen).map(i => `<a class="btn primary" href="#${SEALS[i-1].view}">${esc(SEALS[i-1].name)} megnyitása</a>`).join('')}${a.go ? `<a class="btn primary" href="#${a.go}">Megnyitás</a>` : ''}${nextSeal ? `<span style="opacity:.8;font-size:.9rem">Következő pecsét: ${nextSeal.id}. ${esc(nextSeal.name)} · ${nextSeal.t}</span>` : ''}</div></div>` : '') +
    myYear() + xduo() + xextra() +
    `<div class="cols" style="--n:2">
      ${!FILLS(S.me) ? `<div class="frame"><h2 class="eyebrow">Szia, ${esc(P[S.me])}!</h2><p style="color:var(--fg-2);max-width:48ch;margin-top:8px">${GUEST(S.me) ? 'Vendégként csatlakozol, előzetes kitöltés nélkül.' + (pid(S.me) === 'vendeg' ? ' Ezt a belépőt a többi vendéggel közösen használod, ezért a jelöléseitek és szavazataitok egy résztvevőként számítanak.' : '') : 'Neked nincs előzetes kitöltésed.'} A napon mindenben részt veszel: olvasol, jelölsz, tippelsz, asztalnál dolgozol, zsetont teszel le, és levelet írsz.</p></div>` : `<div class="frame"><div class="bar"><h2 class="eyebrow">A te kitöltésed, ${esc(P[S.me])}</h2><span class="chip ${n === nst ? 'good' : 'warn'}">${n} / ${nst} lépés</span></div>
        <div class="row sp"><p style="color:var(--fg-2);max-width:44ch">${canFill() ? (n === nst ? 'Kinyílt az ablakod. A lezárásig még bármit átírhatsz.' : MINI(S.me) ? 'Neked csak két rövid kérdés jut, kb. 10 perc. Menthetsz és visszatérhetsz.' : 'Kb. 45–60 perc. Menthetsz és visszatérhetsz, a lezárásig bármit átírhatsz.') : 'A kitöltés lezárult, a válaszaid megtekinthetők.'}</p><a class="btn primary" href="#kitoltes">${canFill() ? (n === nst ? 'Átnézem a válaszaim' : n ? 'Folytatom a kitöltést' : 'Elkezdem') : 'Megnézem'}</a></div></div>`}
      <div class="frame whoframe"><div class="bar"><h2 class="eyebrow">Ki van kész</h2><span class="chip line">csak az állapot látszik</span></div>
        <div class="row">${P.map((p, i) => { if (!FILLS(i)) return ''; const d = doneCount(i), t = NST(i); return `<span class="chip ${d === t ? 'good' : 'warn'}">${av(i, 's')}${esc(p)} · ${d === t ? 'kész' : d + '/' + t}</span>`; }).join('')}</div></div>
    </div>
    ${S.phase === 'utana' && FILLS(S.me) ? `<div class="frame"><div class="row sp"><div><h2 class="eyebrow">A te lapod emlékbe</h2><p class="mut" style="margin-top:6px;max-width:60ch">A neked írt üzenetek és a saját válaszaid egy nyomtatható lapon. Csak te látod. Nyomtathatod (a nyomtatási ablakban PDF-be is mentheted), letöltheted fájlként, a köszöneteket pedig képként is elteheted.</p></div><div class="row">${kudosFor(S.me).length ? `<button class="btn primary" data-act="kudos-png">Köszöneteim letöltése képként</button>` : ''}<button class="btn" data-act="export" data-v="mine">Saját lap letöltése</button><button class="btn" data-act="print" data-v="mine">Saját lap nyomtatása</button></div></div></div>` : ''}
    ${drawBox(false)}
    <div class="frame sealframe"><div class="bar"><h2 class="eyebrow">Hét pecsét a menetrend sorrendjében</h2><span class="chip line">${SEALS.filter(s => sealOpen(s.id)).length} / 7 nyitva</span></div>
      <div class="wseals" id="pecsetek">${SEALS.map(s => `<a href="#${s.view}" class="wseal ${sealState(s)}" data-ws="${s.id}">${wax(s.id, sealState(s))}<b>${s.id}. ${esc(s.name)}</b><small data-wst="${s.id}">${sealText(s)}</small></a>`).join('')}</div></div>` + xteam();
};

/* az új kolléga rövid lapja: öt téma, amivel foglalkozna, és két mondat magáról */
function miniForm() {
  const p = S.me, ok = canFill(), d = stepDone(p), st = Math.min(S.step, 2), m = S.mini[p], n = d.filter(Boolean).length;
  const b = st === 1 ? `<p class="note"><b>1. kérdés.</b> Írj öt konkrét témát, amivel szívesen foglalkoznál nálunk, és jelöld, melyik fókuszhoz áll a legközelebb. A napon ezek a többiek 2027-es kívánságai mellé kerülnek.</p>` + focusHelp(27) +
      S.wishes.filter(w => w.who === p).map((w, i) => `<div class="qline w2"><label class="f">${i + 1}. téma<input type="text" data-k="wishes" data-id="${w.id}" data-f="text" value="${esc(w.text)}" placeholder="${esc(WPH[i])}" maxlength="300"${dis(ok)}></label><label class="f">Fókusz<select data-k="wishes" data-id="${w.id}" data-f="focus" data-num="1"${dis(ok)}>${opt(FSHORT, w.focus)}</select></label></div>`).join('')
    : `<p class="note"><b>2. kérdés.</b> Két rövid válasz magadról. A napon a csapat a víziók mellett olvassa majd.</p><div class="cols" style="--n:2">
        <label class="f">Miben szeretnél fejlődni?<textarea id="mini-grow" maxlength="1000" placeholder="pl. Szeretnék magabiztosabban prezentálni, és megtanulni gyorsan prototípust építeni."${dis(ok)}>${esc(m.grow)}</textarea></label>
        <label class="f">Mit vársz tőlünk és a cégtől?<textarea id="mini-expect" maxlength="1000" placeholder="pl. Türelmes mentorokat és olyan feladatokat, ahol számít a véleményem."${dis(ok)}>${esc(m.expect)}</textarea></label></div>`;
  return head('Isten hozott, ' + esc(P[p]) + '!', ok ? 'Neked csak két rövid kérdés jut, kb. 10 perc. Amit ide írsz, azt a napig senki más nem látja, a házigazda sem.' : 'A kitöltés lezárult, a válaszaid csak olvashatók.') +
    `<div class="frame"><div class="bar"><div class="steps" id="steps">${['Öt téma', 'Rólad'].map((x, i) => `<button class="btn small${d[i] ? ' ok' : ''}" data-act="step" data-v="${i + 1}" aria-pressed="${st === i + 1}">${i + 1}. ${x} </button>`).join('')}</div><span class="chip ${n === 2 ? 'good' : 'warn'}" id="prog">${n} / 2 kész</span></div>${b}
      <div class="row sp" style="margin-top:18px"><button class="btn" data-act="step" data-v="1"${dis(st > 1)}>← Előző</button><span class="mut" id="saved" role="status">Minden módosítás magától mentődik</span>${st < 2 ? `<button class="btn primary" data-act="step" data-v="2">Következő →</button>` : `<a class="btn primary" href="#kezdolap">Kész, vissza a kezdőlapra</a>`}</div></div>`;
}

R.kitoltes = () => {
  if (MINI(S.me)) return miniForm();
  if (!PRE(S.me)) return head('Saját kitöltés', 'Neked nincs előzetes kitöltésed, ezt a részt kihagyhatod.') + `<div class="lock"><div class="big">Találkozunk a napon</div><p style="color:var(--fg-2);max-width:52ch">A többiek hét kérdésre válaszolnak előre az idei évükről. A napon együtt nyitjuk ki a válaszokat, és onnantól te is mindenben részt veszel.</p><a class="btn primary" href="#kezdolap">Vissza a kezdőlapra</a></div>`;
  const p = S.me, ok = canFill(), d = stepDone(p), st = S.step;
  const names = ['Mivel foglalkoztam','Kedvencek','Közös siker','Köszönetek','Öt dolog 2027-re','Vízió','IT-akadályok'];
  const fld = (k, id, f, val, ph, ta, max) => ta ? `<textarea data-k="${k}" data-id="${id}" data-f="${f}" placeholder="${esc(ph || '')}"${max ? ` maxlength="${max}"` : ''}${dis(ok)}>${esc(val)}</textarea>` : `<input type="text" data-k="${k}" data-id="${id}" data-f="${f}" value="${esc(val)}" placeholder="${esc(ph || '')}"${k === 'entries' && f === 'text' ? ' list="sugg" autocomplete="off"' : ''}${max ? ` maxlength="${max}"` : ''}${dis(ok)}>`;
  const sel = (k, id, f, arr, cur) => `<select data-k="${k}" data-id="${id}" data-f="${f}" data-num="1"${dis(ok)}>${opt(arr, cur)}</select>`;
  let b = '';
  if (st === 1) {
    b = `<p class="note"><b>1. kérdés.</b> Írd össze tételesen, mivel foglalkoztál 2026-ban. Munkacím elég; bizalmas üzleti részlet és játékosadat ne kerüljön bele.</p>` + focusHelp(26) +
      S.entries.filter(e => e.who === p).map(e => `<div class="qline"><label class="f">Tétel${fld('entries', e.id, 'text', e.text, 'Kezdd el írni, pl. InnoChallenge…')}</label><label class="f">Mikor${sel('entries', e.id, 'q', QS, e.q)}</label><label class="f">Fókusz${sel('entries', e.id, 'focus', FSHORT, e.focus)}</label><button class="btn small" data-act="del" data-k="entries" data-id="${e.id}"${dis(ok)} aria-label="Tétel törlése">Törlés</button>
        <div class="row" style="grid-column:1/-1"><span style="font-size:.8rem;font-weight:700;color:var(--fg-2)">Kivel:</span>${P.map((n, i) => i === p || !PRE(i) ? '' : `<button class="btn small" data-act="with" data-id="${e.id}" data-p="${i}" aria-pressed="${e.with.includes(i)}"${dis(ok)}>${esc(n)}</button>`).join('')}</div></div>`).join('') +
      `<datalist id="sugg">${SUGG.map(x => `<option value="${esc(x[0])}">${esc(FSHORT[x[1]])}</option>`).join('')}</datalist><div class="row" style="margin-top:12px"><button class="btn" data-act="add-entry"${dis(ok)}>+ Új tétel</button><span class="mut" style="font-size:.84rem">Gépelés közben felkínáljuk az osztály 2026-os témáit; ha választasz egyet, a fókusz is beáll. Bármi mást is beírhatsz.</span></div>
      <div class="redo"><h3>Amit utólag másképp csinálnék <span class="chip line">nem kötelező</span></h3>
        <p class="mut">Legfeljebb három rövid sor arról, amit 2026-ban ma már máshogy csinálnál. Helyzetet vagy munkamódot írj le, ne kollégát. A napon az Év-falon jelenik meg, név nélkül, és ebből indul a „mi vitte el az energiát, mi maradt félbe” beszélgetés. A felületen nem látszik, ki írta, de az adatbázisban a sor a tiéd marad, ezért olyat írj, amit névvel is vállalnál.</p>
        ${S.redo.filter(r => r.who === p).map((r, i) => `<label class="f">${i + 1}. sor${fld('redo', r.id, 'text', r.text, i ? '' : 'pl. Korábban kellett volna bevonni a szakterületet', false, 200)}</label>`).join('')}</div>`;
  } else if (st === 2) {
    const named = S.entries.filter(e => e.who === p && e.text.trim()), nf = named.filter(e => e.fav).length;
    b = `<p class="note"><b>2. kérdés.</b> Jelöld meg a 3–5 kedvenc feladatodat vagy eredményedet, és írd oda egy mondatban, miért. A napon ebből a mondatból találgatjuk, kié lehet, ezért a feladat nevét ne írd bele. <span class="chip ${nf >= 3 && nf <= 5 ? 'good' : 'warn'}">${nf} jelölve</span></p>` +
      (named.length ? '' : `<p class="mut" style="margin-top:12px">Előbb vegyél fel tételeket az 1. lépésben.</p>`) +
      named.map(e => `<div class="qline fav"><button class="btn small" data-act="fav" data-id="${e.id}" aria-pressed="${e.fav}"${dis(ok)}>${e.fav ? '★ Kedvenc' : '☆ Jelölöm'}</button><span>${esc(e.text)}<br><small style="color:var(--fg-2)">${e.with.map(i => P[i]).join(', ') || 'egyedül'}</small></span>${e.fav ? `<label class="f"><span class="sr">Miért ez a kedvenced?</span>${fld('entries', e.id, 'why', e.why, 'Miért ez a kedvenced?')}</label>` : '<span></span>'}</div>`).join('');
  } else if (st === 3) {
    const s = S.succ.find(x => x.who === p);
    b = `<p class="note"><b>3. kérdés.</b> Egy nagy közös siker osztályszinten. Lehet kézzelfogható eredmény vagy az együttműködésről szóló.</p><div class="qline w2"><label class="f">A siker${fld('succ', s.id, 'text', s.text, 'pl. Megtartottuk az első CoLab Műhelyt, három igazgatósággal együtt', true)}</label><label class="f">Típus<select data-k="succ" data-id="${s.id}" data-f="type"${dis(ok)}><option value="hard"${s.type === 'hard' ? ' selected' : ''}>kézzelfogható eredmény</option><option value="soft"${s.type === 'soft' ? ' selected' : ''}>együttműködés, kultúra</option></select></label></div>`;
  } else if (st === 4) {
    b = `<p class="note"><b>4. kérdés.</b> Mindenkinek egy pozitív dolog, amit kiemelnél vele kapcsolatban, vagy amit megköszönnél. Névvel jelenik meg, és a napon te olvasod fel. Segít, ha így kezded: „Köszönöm, hogy amikor…” vagy „Azt tanultam tőled, hogy…”.</p><div class="cols" style="--n:2">` +
      S.kudos.filter(k => k.from === p).map(k => `<label class="f"><span>${av(k.to, 's')}${esc(P[k.to])}${MINI(k.to) ? ' <span class="chip line">üdvözlés · nem kötelező</span>' : ''} <i data-cnt="${k.id}">${k.text.length} / 300</i></span>${fld('kudos', k.id, 'text', k.text, MINI(k.to) ? 'pl. Isten hozott! Kérdezz bátran, itt mindenki segít.' : 'pl. Köszönöm, hogy amikor elakadtam a prototípussal, leültél mellém.', true, 300)}</label>`).join('') + `</div>`;
  } else if (st === 5) {
    b = `<p class="note"><b>5. kérdés.</b> Öt konkrét dolog, amivel 2027-ben foglalkoznál. Jelöld, melyik fókuszhoz tartozik, és hogy vezetnéd-e.</p>` + focusHelp(27) +
      S.wishes.filter(w => w.who === p).map((w, i) => `<div class="qline wish"><label class="f">${i+1}. dolog${fld('wishes', w.id, 'text', w.text, WPH[i])}</label><label class="f">Fókusz${sel('wishes', w.id, 'focus', FSHORT, w.focus)}</label><label class="f">Szerep<select data-k="wishes" data-id="${w.id}" data-f="role"${dis(ok)}><option value="lead"${w.role === 'lead' ? ' selected' : ''}>vezetném</option><option value="join"${w.role === 'join' ? ' selected' : ''}>részt vennék</option></select></label></div>`).join('');
  } else if (st === 6) {
    const lv = ['Én: mikor lennék elégedett magammal?','Csapat: mikor lennék elégedett velünk?','Cég: mikor lennék elégedett a céggel? (nem kötelező)'];
    b = `<p class="note"><b>6. kérdés.</b> 2027 decembere van. Mikor lennél elégedett? Egy-egy mondat szintenként; a napon felolvasod.</p><div class="cols" style="--n:3">` +
      S.visions.filter(v => v.who === p).map(v => `<label class="f">${lv[v.level]}${fld('visions', v.id, 'text', v.text, VPH[v.level], true)}</label>`).join('') + `</div>`;
  } else {
    b = `<p class="note"><b>7. kérdés.</b> Mi volt az a konkrét dolog 2026-ban, amit IT- vagy biztonsági korlát miatt nem tudtál megcsinálni? Legfeljebb három eset, nevek nélkül: a helyzetet írd le, ne a kollégát. Ezekből lesznek a Kérés-lap esetpéldái.</p>` +
      S.blockers.filter(x => x.who === p).map(x => `<div class="qline w3"><label class="f">Mit akartál megcsinálni?${fld('blockers', x.id, 'want', x.want, 'pl. Ügyfélvisszajelzések elemzése AI-eszközzel')}</label><label class="f">Min akadt el?${fld('blockers', x.id, 'block', x.block, 'pl. Az adat besorolása miatt nem tölthető fel')}</label><label class="f">Mi lett volna az eredmény?${fld('blockers', x.id, 'result', x.result, 'pl. Napok helyett órák alatt kész elemzés')}</label><button class="btn small" data-act="del" data-k="blockers" data-id="${x.id}"${dis(ok)}>Törlés</button></div>`).join('') +
      `<div class="row" style="margin-top:12px"><button class="btn" data-act="add-block"${dis(ok && S.blockers.filter(x => x.who === p).length < 3)}>+ Új eset</button><button class="btn small" data-act="noblock" aria-pressed="${S.noBlock[p]}"${dis(ok)}>Nem volt ilyen esetem</button></div>`;
  }
  return head('Saját kitöltés', ok ? 'Hét lépés, kb. 45–60 perc. Amit ide írsz, azt a napig senki más nem látja, a házigazda sem.' : 'A kitöltés lezárult, a válaszaid csak olvashatók.') +
    `<div class="frame"><div class="bar"><div class="steps" id="steps">${names.map((n, i) => `<button class="btn small${d[i] ? ' ok' : ''}" data-act="step" data-v="${i+1}" aria-pressed="${st === i+1}">${i+1}. ${n} </button>`).join('')}</div><span class="chip ${doneCount(p) === 7 ? 'good' : 'warn'}" id="prog">${doneCount(p)} / 7 kész</span></div>${b}
      <div class="row sp" style="margin-top:18px"><button class="btn" data-act="step" data-v="${st-1}"${dis(st > 1)}>← Előző</button><span class="mut" id="saved" role="status">Minden módosítás magától mentődik</span>${st < 7 ? `<button class="btn primary" data-act="step" data-v="${st+1}">Következő →</button>` : `<a class="btn primary" href="#kezdolap">Kész, vissza a kezdőlapra</a>`}</div></div>`;
};

R['egy-szo'] = () => {
  const w = S.words[S.me], col = k => S.words.map((x, p) => x[k] ? `<b data-l="${p%5+1}" style="font-size:${1.3 + (x[k].length % 4) * .35}rem" title="${esc(P[p])}">${esc(x[k])}</b>` : '').join('');
  return head('Egy szó <em>reggel, egy este</em>', 'Reggel egy szó a 2026-odról, a nap végén egy 2027-re. A kettő együtt adja a nap keretét.') +
    `<div class="cols" style="--n:2"><div class="frame"><h2 class="eyebrow">2026 egy szóban</h2><div class="words" style="margin:14px 0 18px;min-height:70px">${col('a') || '<span class="mut">Itt jelennek meg a szavak, ahogy beírjátok.</span>'}</div><label class="f">A te szavad<input type="text" id="word-a" maxlength="24" value="${esc(w.a)}"${dis(S.phase === 'nap')}></label></div>
      <div class="frame"><h2 class="eyebrow">2027 egy szóban</h2><div class="words" style="margin:14px 0 18px;min-height:70px">${col('b') || '<span class="mut">A zárásnál töltjük ki.</span>'}</div><label class="f">A te szavad<input type="text" id="word-b" maxlength="24" value="${esc(w.b)}"${dis(S.phase === 'nap')}></label></div></div>`;
};

R.hazigazda = () => {
  if (!isHost()) return `<div class="lock"><div class="big">Ez a házigazda nézete</div><p style="color:var(--fg-2)">Ezt a nézetet csak a házigazda éri el.</p></div>`;
  const day = S.phase === 'nap', a = AGENDA[S.block];
  /* hány eszközről lépett be: háromnál több gyanús, a link kikerülhetett */
  const dev = p => { const n = SUM.devices ? (typeof SUM.devices[pid(p)] === 'number' ? SUM.devices[pid(p)] : 0) : null; return n == null ? '<span class="mut">–</span>' : `<span class="chip ${n > 3 ? 'warn' : 'line'}" title="${n > 3 ? 'Szokatlanul sok eszköz: ha nem ő volt, a linkje kikerülhetett. A letiltás módja a README-ben van.' : 'Ennyi böngészőből lépett be eddig'}">${n}</span>`; };
  return head('Házigazda-nézet', 'A nagy kártya mindig az aktuális blokkot mutatja: mit mondj, mi a következő lépés, melyik pecsét jön.') +
    `<div class="cols" style="--n:3"><div class="col span2">
      <div class="now"><div class="row sp"><h2 class="eyebrow">Most · ${a.t}</h2>${day ? '' : '<span class="chip warn">Pecsétet csak „A nap” fázisban lehet feltörni</span>'}</div><div class="big">${esc(a.n)}</div>${a.cue ? `<p class="cue">${esc(a.cue)}</p>` : ''}
        ${a.s.length ? `<ol>${a.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
        <div class="row"><button class="btn" data-act="timer" data-v="${S.block}">Időzítő: ${a.min} perc</button>
          ${a.seals.map(n => S.seals[n-1].open ? `<a class="btn" href="#${SEALS[n-1].view}">${n}. ${esc(SEALS[n-1].name)}</a>` : `<button class="btn primary" data-act="seal" data-v="${n}"${dis(day)}>${n}. pecsét feltörése</button>`).join('')}
          ${a.go ? `<a class="btn" href="#${a.go}">Megnyitás</a>` : ''}
          <button class="btn" data-act="block" data-v="${S.block+1}" style="margin-left:auto"${dis(S.block < AGENDA.length-1)}>Következő blokk →</button></div></div>
      ${drawBox(true)}
      <div class="frame"><h2 class="eyebrow">Menetrend</h2><div class="ag" style="margin-top:8px">${AGENDA.map((x, i) => `<button data-act="block" data-v="${i}" aria-pressed="${i === S.block}"><time>${x.t}</time><span>${esc(x.n)}</span><span class="row">${x.seals.map(n => `<span class="chip ${S.seals[n-1].open ? 'good' : 'line'}">${n}. ${S.seals[n-1].open ? 'nyitva' : 'zárva'}</span>`).join('')}</span></button>`).join('')}</div></div>
      <div class="frame"><div class="bar"><h2 class="eyebrow">Kitöltések ellenőrzése</h2><span class="chip line">csak darabszámok, tartalom nélkül</span></div>
        <div class="scroll-x"><table class="tbl"><thead><tr><th>Név</th><th>Lépések</th><th>Köszönetet kap</th><th>Eszközök</th><th>Kitöltés</th></tr></thead><tbody>${P.map((n, p) => { if (!FILLS(p)) return ''; const d = doneCount(p), t = NST(p), k = korder(p).length, kn = NPRE() - 1; return `<tr><td>${esc(n)}${MINI(p) ? ' <span class="chip line">új kolléga</span>' : ''}</td><td><span class="chip ${d === t ? 'good' : 'warn'}">${d} / ${t}</span></td><td>${MINI(p) ? `<span class="chip line">${k} üdvözlés</span>` : `<span class="chip ${k === kn ? 'good' : 'warn'}">${k} / ${kn}</span>`}</td><td>${dev(p)}</td><td><button class="btn small" data-act="reopen" data-v="${p}" aria-pressed="${S.reopen[p]}">${S.reopen[p] ? 'Újranyitva' : 'Újranyitás'}</button></td></tr>`; }).join('')}</tbody></table></div>
        <p class="note" style="margin-top:10px"><b>Miért fontos.</b> Ha valaki kevesebb köszönetet kap, mint a többiek, az a köszönetkörben derülne ki. Itt előre látszik, kinek kell még szólni.</p></div></div>
    <div class="col"><div class="frame"><h2 class="eyebrow">Fázis</h2><p class="mut" style="margin:6px 0 10px">${{kitoltes:'A kitöltés nyitva van.', lezarva:'A kitöltés lezárva; a tartalmat még senki nem látja.', nap:'A nap zajlik: a pecsétek feltörhetők.', utana:'A nap lezárult, minden csak olvasható.'}[S.phase]}</p><div class="col">
        ${S.phase === 'kitoltes' ? `<button class="btn" data-act="phase" data-v="lezarva">Kitöltés lezárása</button>` : ''}${S.phase === 'lezarva' ? `<button class="btn primary" data-act="phase" data-v="nap">A nap indítása</button><button class="btn" data-act="phase" data-v="kitoltes">Kitöltés újranyitása mindenkinek</button>` : ''}${S.phase === 'nap' ? `<button class="btn" data-act="phase" data-v="utana">A nap lezárása</button>` : ''}
        <button class="btn small" data-act="export">Adatok mentése fájlba (JSON)</button></div></div>
      <div class="frame"><h2 class="eyebrow">Időzítő</h2><div class="timer" id="timer">--:--</div><p id="timerl" class="mut" style="margin-top:6px">${S.timer ? esc(S.timer.label) : 'Mindenkinél látszik a felső sávban.'}</p><div class="row" style="margin-top:10px"><button class="btn small" data-act="timer-add">+5 perc</button><button class="btn small" data-act="timer-stop">Leállítás</button></div></div>
      <div class="frame"><h2 class="eyebrow">Parkoló</h2><div class="col" style="margin-top:8px">${S.parking.map((t, i) => `<div class="it"><span>${esc(t)}</span><div><button class="btn small" data-act="park-del" data-v="${i}">Kész</button></div></div>`).join('') || '<small class="mut">Ami fontos, de nem ma oldjuk meg.</small>'}</div><form class="row" data-form="park" style="margin-top:10px;flex-wrap:nowrap"><input type="text" placeholder="Új tétel" aria-label="Új parkolótétel"><button class="btn small">Felvesz</button></form></div>
      <div class="frame"><h2 class="eyebrow">Ki, mit, mikorra</h2><div class="col" style="margin-top:8px">${S.todo.map((t, i) => `<div class="it"><span>${esc(t)}</span><div><button class="btn small" data-act="todo-del" data-v="${i}">Törlés</button></div></div>`).join('') || '<small class="mut">A zárásnál a jegyző ezt olvassa fel.</small>'}</div><form class="row" data-form="todo" style="margin-top:10px;flex-wrap:nowrap"><input type="text" placeholder="pl. Kérés-lap letisztázva – két gazda – egy hét" aria-label="Új feladat"><button class="btn small">Felvesz</button></form></div></div></div>`;
};

function network(sel) {
  const pf = PF(), n = pf.length, c = 160, r = 118, pos = {}; pf.forEach((p, i) => { pos[p] = [c + r*Math.sin(i/n*2*Math.PI), c - r*Math.cos(i/n*2*Math.PI)]; });
  const w = {}; S.entries.forEach(e => e.with.forEach(o => { if (!pos[o]) return; const k = Math.min(e.who, o) + '-' + Math.max(e.who, o); w[k] = (w[k] || 0) + 1; }));
  const lines = Object.keys(w).map(k => { const [a, b] = k.split('-').map(Number), on = sel < 0 || a === sel || b === sel; return `<line x1="${pos[a][0].toFixed(1)}" y1="${pos[a][1].toFixed(1)}" x2="${pos[b][0].toFixed(1)}" y2="${pos[b][1].toFixed(1)}" stroke="var(--c3)" stroke-width="${1 + w[k]*1.5}" stroke-linecap="round" opacity="${on ? .7 : .08}"></line>`; }).join('');
  const nodes = pf.map(i => { const q = pos[i]; return `<g><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="19" fill="var(--surface)" stroke="${i === sel ? 'var(--accent)' : 'var(--line)'}" stroke-width="${i === sel ? 4 : 2}"></circle><text x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">${esc(P[i].slice(0, 4))}</text></g>`; }).join('');
  return `<svg class="net" viewBox="0 0 320 320" role="img" aria-label="Ki kivel dolgozott: a vonal vastagsága a közös tételek számát mutatja">${lines}${nodes}</svg>`;
}
function topPairs() {
  const w = {}; S.entries.forEach(e => e.with.forEach(o => { const k = Math.min(e.who, o) + '-' + Math.max(e.who, o); w[k] = (w[k] || 0) + 1; }));
  return Object.keys(w).sort((a, b) => w[b] - w[a]).slice(0, 3).map(k => { const [a, b] = k.split('-'); return P[a] + ' és ' + P[b] + ' (' + w[k] + ')'; }).join(', ');
}
R['ev-fal'] = () => {
  const fp = S.ui.fp, ff = S.ui.ff, all = S.entries.filter(e => e.text.trim());
  const list = all.filter(e => (fp < 0 || e.who === fp || e.with.includes(fp)) && (ff < 0 || e.focus === ff));
  const cnt = FOCUS.map((_, f) => all.filter(e => e.focus === f).length), mx = Math.max(1, ...cnt);
  const ml = ['ezt nem tudtam','büszke vagyok rád','ebből tanultam'];
  const rd = S.redo.map(r => r.text.trim()).filter(Boolean).sort((a, b) => a.localeCompare(b, 'hu'));   /* ábécérendben, hogy a sorrend ne árulja el a szerzőt */
  const card = e => `<div class="it" data-l="${e.focus || ''}"><b>${esc(e.text)}</b><small>${esc(P[e.who])}${e.with.length ? ' + ' + e.with.map(i => esc(P[i])).join(', ') : ''} · ${esc(FSHORT[e.focus])}</small><div class="mk">${ml.map((m, mi) => `<button data-act="mk" data-id="${e.id}" data-v="${mi}" aria-pressed="${e.mk[mi].includes(S.me)}"${dis(S.phase === 'nap')}>${m} · ${e.mk[mi].length}</button>`).join('')}</div></div>`;
  return head('2026 <em>egy falon</em>', 'Minden előre beírt tétel időszak és fókusz szerint. Olvasd végig csendben, és tegyél le jelölőket.') +
    `<div class="cols" style="--n:3"><div class="frame"><h2 class="eyebrow">2026 számokban</h2><div class="cols" style="--n:3;margin-top:12px">${[[all.length,'tétel'],[all.filter(e => e.with.length > 1).length,'legalább hárman vitték'],[all.reduce((n, e) => n + e.mk[0].length + e.mk[1].length + e.mk[2].length, 0),'letett jelölő']].map(x => `<div><div class="big">${x[0]}</div><span class="mut">${x[1]}</span></div>`).join('')}</div></div>
      <div class="frame"><h2 class="eyebrow">Tételek fókuszonként</h2><div class="bars in" style="margin-top:12px">${[1,2,3,4,5,0].map(f => `<div data-l="${f || ''}"><span>${esc(FSHORT[f])}</span><i style="--v:${(cnt[f]/mx*100).toFixed(0)}%"></i><b>${cnt[f]}</b></div>`).join('')}</div></div>
      <div class="frame"><h2 class="eyebrow">Ki kivel dolgozott</h2>${network(fp)}<p class="mut" style="margin-top:8px">A legtöbb közös tétel: ${esc(topPairs())}.</p></div></div>
    <div class="frame"><div class="bar"><div class="row"><b style="font-size:.84rem">Személy:</b><button class="btn small" data-act="fp" data-v="-1" aria-pressed="${fp < 0}">Mindenki</button>${P.map((n, i) => PRE(i) ? `<button class="btn small" data-act="fp" data-v="${i}" aria-pressed="${fp === i}">${esc(n)}</button>` : '').join('')}</div>
      <div class="row"><b style="font-size:.84rem">Fókusz:</b><button class="btn small" data-act="ff" data-v="-1" aria-pressed="${ff < 0}">Mind</button>${[1,2,3,4,5,0].map(f => `<button class="btn small" data-act="ff" data-v="${f}" aria-pressed="${ff === f}">${esc(FSHORT[f])}</button>`).join('')}</div></div>
      ${rd.length ? `<div class="redo wall"><div class="colh">Amit utólag másképp csinálnánk<small>${rd.length} sor · név nélkül</small></div><ul>${rd.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
      ${list.some(e => e.q === 4) ? `<div class="col" style="margin-bottom:16px"><div class="colh">Egész évben<small>${list.filter(e => e.q === 4).length} tétel</small></div><div class="cols" style="--n:4">${list.filter(e => e.q === 4).map(card).join('')}</div></div>` : ''}
      <div class="cols" style="--n:4">${QS.slice(0, 4).map((q, qi) => `<div class="col"><div class="colh">${q}<small>${list.filter(e => e.q === qi).length} tétel</small></div>${list.filter(e => e.q === qi).map(card).join('') || '<small class="mut">Nincs tétel ezzel a szűréssel.</small>'}</div>`).join('')}</div></div>`;
};

/* személyenként egy kedvenc kerül a játékba: legfeljebb kilenc kör, a menetrend szerint három megy le */
const rounds = () => P.map((_, p) => S.entries.find(e => e.who === p && e.fav && e.text.trim() && e.why.trim())).filter(Boolean).sort((a, b) => (a.text.length*7 + a.who*13) % 17 - (b.text.length*7 + b.who*13) % 17);
R.kitalalod = () => {
  const f = rounds(); if (!f.length) return head('Kitalálod, <em>kié?</em>', 'Még senki nem írt indoklást a kedvencéhez.');
  const i = Math.min(S.guess.i, f.length-1), e = f[i], shown = !!S.guess.shown[e.id], tip = S.guess.tips[e.id + '_' + S.me], mine = e.who === S.me;
  const tp = P.map((_, p) => S.guess.tips[e.id + '_' + p]).filter(t => t != null), ntip = shown ? tp.length : ((SUM.tips || {})[e.id] || 0);
  const score = P.map((n, p) => [n, f.filter(x => S.guess.shown[x.id] && S.guess.tips[x.id + '_' + p] === x.who).length]).sort((a, b) => b[1] - a[1]).filter(x => x[1]);
  return head('Kitalálod, <em>kié?</em>', 'Valaki ezért szerette az egyik idei feladatát. Kié lehet? Mindenki tippel, aztán a házigazda leleplezi.') +
    `<div class="cols" style="--n:3"><div class="frame span2"><div class="bar"><h2 class="eyebrow">${i+1}. kör</h2><span class="chip line">${ntip} tipp érkezett</span></div>
      <div class="big" style="max-width:26ch">„${esc(e.why)}”</div>
      ${shown ? `<p style="margin-top:14px;font-size:1.1rem"><b>${esc(P[e.who])}</b> kedvence: ${esc(e.text)} <span class="chip dot" data-l="${e.focus || ''}">${esc(FSHORT[e.focus])}</span></p><p class="row" style="margin-top:8px"><span class="chip line">${tp.filter(t => t === e.who).length} / ${tp.length} találta el</span>${mine ? '' : `<span class="chip ${tip === e.who ? 'good' : 'warn'}">${tip == null ? 'Nem tippeltél' : tip === e.who ? 'Eltaláltad' : 'A tipped: ' + esc(P[tip])}</span>`}</p>`
        : mine ? `<p class="note" style="margin-top:14px"><b>Ez a te kedvenced.</b> Ne áruld el, figyeld, ki ismer jól.</p>`
        : `<p class="mut" style="margin-top:14px">Szerinted kié? A tipped a leleplezésig módosítható.</p><div class="row" style="margin-top:8px">${P.map((n, p) => p === S.me || !PRE(p) ? '' : `<button class="btn" data-act="tip" data-id="${e.id}" data-v="${p}" aria-pressed="${tip === p}">${esc(n)}</button>`).join('')}</div>`}
      ${isHost() ? `<div class="row sp" style="margin-top:20px"><button class="btn" data-act="guess-go" data-v="${i-1}"${dis(i > 0)}>← Előző</button><button class="btn primary" data-act="reveal" data-id="${e.id}"${shown ? '' : ' data-next'}${dis(!shown)}>Leleplezés</button><button class="btn" data-act="guess-go" data-v="${i+1}"${shown ? ' data-next' : ''}${dis(i < f.length-1)}>Következő kör →</button></div>` : `<p class="mut" style="margin-top:20px">A leleplezést és a következő kört a házigazda indítja.</p>`}</div>
    <div class="frame"><h2 class="eyebrow">Ki ismeri legjobban a csapatot</h2><div class="col" style="margin-top:10px">${score.map(x => `<div class="row sp"><b>${esc(x[0])}</b><span class="chip good">${x[1]} találat</span></div>`).join('') || '<span class="mut">Az első leleplezés után jelenik meg.</span>'}</div></div></div>`;
};

R['kozos-siker'] = () => {
  const st = S.phase === 'utana' ? 'closed' : S.vote, live = S.succ.filter(s => !s.into && s.text.trim());
  if (st === 'closed') live.sort((a, b) => b.votes.length - a.votes.length);
  const mine = S.succ.reduce((n, s) => n + s.votes.filter(v => v === S.me).length, 0), sel = S.ui.sel;
  const voted = SUM.voted || 0, canVote = PRE(S.me);
  const info = {merge:'1. lépés: az azonos sikereket a házigazda összevonja.', vote:'2. lépés: szavazás. Fejenként három pont, egy kártyára több is adható. Az állás a lezárásig rejtve marad.', closed:'A szavazás lezárult. A három legtöbb pontot kapott siker az év három közös sikere.'}[st];
  return head('Az év <em>közös sikere</em>', info) +
    `<div class="frame"><div class="bar"><span class="row">${st === 'vote' ? `${canVote ? `<span class="chip ${mine < 3 ? 'warn' : 'good'}">${3 - mine} pontod maradt</span>` : '<span class="chip line">Erről azok szavaznak, akik itt voltak 2026-ban</span>'}<span class="chip line">${voted} / ${NPRE()} ember szavazott</span>` : st === 'merge' ? `<span class="chip line">${live.length} kártya</span>` : '<span class="chip good">Végeredmény</span>'}</span>
      ${isHost() && st === 'merge' ? `<span class="row"><span class="mut">Összevonáshoz jelölj ki két kártyát</span><button class="btn small" data-act="merge"${dis(sel.length === 2)}>Összevonás</button><button class="btn small primary" data-act="vote-open">Szavazás indítása</button></span>` : ''}
      ${isHost() && st === 'vote' ? `<button class="btn small primary" data-act="vote-close">Szavazás lezárása és eredmény</button>` : ''}</div>
      <div class="cols" style="--n:3">${live.map((s, i) => { const m = S.succ.filter(x => x.into === s.id), my = s.votes.filter(v => v === S.me).length, top = st === 'closed' && i < 3 && s.votes.length;
        return `<div class="it${top ? ' hi' : ''}" data-l="${top ? 1 : ''}"><b>${top ? (i+1) + '. ' : ''}${esc(s.text)}</b><small>${s.type === 'soft' ? 'együttműködés, kultúra' : 'kézzelfogható eredmény'}${m.length ? ' · összevonva: ' + (m.length + 1) + ' beírás' : ''}</small>
        ${st === 'closed' ? `<span class="big" style="font-size:1.5rem">${s.votes.length} <small style="font-family:var(--body)">pont</small></span>` : ''}
        ${st === 'vote' ? `<div class="row sp"><span class="chip ${my ? 'good' : 'line'}">tőled: ${my} pont</span><span class="row"><button class="btn small" data-act="unvote" data-id="${s.id}"${dis(my > 0 && canVote)} aria-label="Egy pont visszavétele">−1</button><button class="btn small primary" data-act="vote" data-id="${s.id}"${dis(mine < 3 && canVote)} aria-label="Egy pont erre">+1 pont</button></span></div>` : ''}
        ${st === 'merge' && isHost() ? `<div><button class="btn small" data-act="sel" data-id="${s.id}" aria-pressed="${sel.includes(s.id)}">Összevonásra jelölöm</button></div>` : ''}</div>`; }).join('')}</div></div>
    <div class="frame"><h2 class="eyebrow">2026 három mondatban</h2><textarea id="three" aria-label="2026 három mondatban" style="margin-top:10px;min-height:110px" placeholder="A közösen véglegesített három mondat. Ez megy az év végi összefoglalókba is."${dis(isHost())}>${esc(S.three)}</textarea>${isHost() ? '' : '<small class="mut">A végleges változatot a házigazda rögzíti.</small>'}</div>`;
};

R.koszonetfal = () => {
  const all = S.phase === 'utana', sel = S.envSel, n = sel == null ? 0 : S.env[sel], ord = sel == null ? [] : korder(sel), own = sel === S.me;
  const text = f => { const k = S.kudos.find(k => k.to === sel && k.from === ix(f)); return (k && k.text) || '…'; };   /* a szöveg csak akkor érkezik meg, amikor a házigazda odaléptet */
  const msgs = (all ? (own ? ord : []) : ord.slice(0, n)).map(f => ({from:ix(f), text:text(f)})), cur = msgs[n-1];
  const small = l => l.map(k => `<div class="it" data-l="5"><span>${esc(k.text)}</span><small>${esc(P[k.from])}</small></div>`).join('');
  return head('Köszönetfal', all ? 'A nap után mindenki csak a saját borítékját látja.' : 'Mindenkinek egy boríték, benne a többiek üzenetei. Akinek a borítékja nyílik, csak hallgat, és a végén annyit mond: köszönöm.') +
    `<div class="envs" style="--ne:${P.filter((_, i) => FILLS(i)).length}">${P.map((p, i) => !FILLS(i) ? '' : `<button class="env${S.env[i] || (all && i === S.me) ? ' open' : ''}" data-act="env" data-v="${i}" aria-pressed="${sel === i}">${av(i)}${esc(p)}<small>${all ? (i === S.me ? 'a te lapod' : 'csak ő látja') : S.env[i] ? S.env[i] + ' / ' + korder(i).length + ' üzenet' : 'zárva'}</small></button>`).join('')}</div>` +
    (sel == null ? `<p class="note">${isHost() ? 'Válassz egy borítékot.' : all ? 'A saját borítékodat a neveddel jelölt gombbal nyitod meg.' : 'A borítékokat a házigazda nyitja; itt mindig az jelenik meg, amelyik éppen sorra került.'}</p>` :
    `<div class="row sp"><span class="big">${esc(P[sel])} borítékja</span><span class="row">${isHost() && !all ? `<button class="btn primary" data-act="env-next" data-next${dis(n < ord.length)}>${n >= ord.length && n ? 'Minden üzenet megnyitva' : n ? 'Következő üzenet' : 'Boríték nyitása'}</button><span class="mut hostonly">A → billentyűvel is léptethető</span>` : ''}${own && (all || (n && n >= ord.length)) ? `${kudosFor(S.me).length ? `<button class="btn primary" data-act="kudos-png">Letöltés képként</button>` : ''}<button class="btn" data-act="export" data-v="mine">Saját lap letöltése</button><button class="btn" data-act="env-copy">Saját lap másolása</button><button class="btn" data-act="print" data-v="mine">Saját lap nyomtatása</button>` : ''}</span></div>` +
    (all ? (own ? `<div class="cols" style="--n:2">${small(msgs)}</div>` : `<p class="note">Ezt a borítékot a nap után csak ${esc(P[sel])} látja.</p>`) : !n ? `<div class="lock" style="padding-block:44px"><div class="ring">${ord.length}</div><p class="mut">${ord.length} üzenet vár a borítékban.</p></div>` :
      `<figure class="kq" aria-live="polite"><div class="dots" role="img" aria-label="${n}. üzenet a ${ord.length}-ből">${ord.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><blockquote>„${esc(cur.text)}”</blockquote><figcaption>${av(cur.from)}${esc(P[cur.from])}</figcaption></figure>` +
      (n > 1 ? `<h2 class="eyebrow">Korábbi üzenetek</h2><div class="cols" style="--n:2">${small(msgs.slice(0, n-1).reverse())}</div>` : '')));
};

{ const k0 = R.koszonetfal; R.koszonetfal = () => k0() + leadBox(); }
R.cimlap = () => {
  const lv = ['Én','A csapat','A cég'];
  return head('2027 decembere: <em>elégedettek vagyunk</em>', 'Mikor lennénk elégedettek jövő év végén? Mindenki felolvassa a sajátját.') +
    `<div class="cols" style="--n:3">${lv.map((l, i) => `<div class="col"><div class="colh" data-l="${i*2+1}">${l}<small>${S.visions.filter(v => v.level === i && v.text.trim()).length} mondat</small></div>${S.visions.filter(v => v.level === i && v.text.trim()).map(v => `<div class="it${v.hi ? ' hi' : ''}" data-l="${i*2+1}"><span>${esc(v.text)}</span><div class="row sp"><small>${esc(P[v.who])}</small>${isHost() ? `<button class="btn small" data-act="hi" data-id="${v.id}" aria-pressed="${v.hi}">Kiemelem</button>` : ''}</div></div>`).join('')}</div>`).join('')}</div>` +
    P.map((n, p) => MINI(p) && (S.mini[p].grow.trim() || S.mini[p].expect.trim()) ? `<div class="frame newbie"><h2 class="eyebrow">${av(p)}Új kollégánk: ${esc(n)}</h2><div class="cols" style="--n:2;margin-top:12px"><div class="it" data-l="2"><small>Amiben fejlődni szeretne</small><span>${esc(S.mini[p].grow) || '–'}</span></div><div class="it" data-l="4"><small>Amit tőlünk és a cégtől vár</small><span>${esc(S.mini[p].expect) || '–'}</span></div></div></div>` : '').join('');
};

/* szófelhő: a leggyakoribb érdemi szavak egy szöveglistából (legalább kétszer szerepeljenek) */
const STOP = new Set('és vagy hogy egy az is de nem meg még már mint ami amit aki akik lesz lenne volna kell lehet csak majd való valamint illetve által után előtt között szerint saját több minden egyik másik első ezt azt ezek azok ilyen olyan nekem nekünk velünk nálunk egész közös való legyen lenni hozzá mellé felé alatt fölött pedig hanem ahol amikor amely amelyet'.split(' '));
function cloud(list, max) {
  const c = {}; list.forEach(t => { const seen = {}; String(t).toLowerCase().split(/[^0-9a-záéíóöőúüű-]+/).forEach(w => { w = w.replace(/^-+|-+$/g, ''); if (w.length > 3 && !STOP.has(w) && !/^\d+$/.test(w) && !seen[w]) { seen[w] = 1; c[w] = (c[w] || 0) + 1; } }); });
  return Object.keys(c).filter(w => c[w] > 1).sort((a, b) => c[b] - c[a] || a.localeCompare(b, 'hu')).slice(0, max).map(w => [w, c[w]]);
}
R.fokuszterkep = () => {
  const w = S.wishes.filter(x => x.text.trim()), cl = cloud(w.map(x => x.text), 28), cmx = cl.length ? cl[0][1] : 1, cmn = cl.length ? cl[cl.length - 1][1] : 1;
  return head(`${w.length} kívánság <em>az öt fókuszon</em>`, 'Hol torlódunk, és melyik fókuszra nem jelentkezett senki? Itt még senki nem vállal semmit, a szerepeket a Piactéren rendezzük.') +
    (cl.length > 4 ? `<div class="frame"><div class="bar"><h2 class="eyebrow">Miről írtunk a legtöbbet</h2><span class="chip line">a kívánságok leggyakoribb szavai</span></div><div class="words cloud" style="margin-top:12px">${cl.map((x, i) => `<b data-l="${i % 5 + 1}" style="font-size:${(cmx > cmn ? 1 + (x[1] - cmn) / (cmx - cmn) * 1.5 : 1.4).toFixed(2)}rem" title="${x[1]} említés">${esc(x[0])}</b>`).join('')}</div></div>` : '') +
    `<div class="cols" style="--n:6">${[1,2,3,4,5,0].map(f => { const l = w.filter(x => x.focus === f), ld = l.filter(x => x.role === 'lead').length;
      return `<div class="col"><div class="colh" data-l="${f || ''}">${esc(FSHORT[f])}<small>${l.length}</small></div><div class="row"><span class="chip ${ld ? 'good' : 'crit'}">${ld ? ld + ' vezetné' : 'nincs, aki vezetné'}</span>${l.length >= 10 ? '<span class="chip warn">torlódás</span>' : ''}</div>
        ${l.map(x => `<div class="it" data-l="${f || ''}"><span>${esc(x.text)}</span><small>${esc(P[x.who])} · ${x.role === 'lead' ? 'vezetném' : 'részt vennék'}</small>${isHost() ? `<select data-k="wishes" data-id="${x.id}" data-f="focus" data-num="1" data-re="1" aria-label="Átsorolás másik fókuszra">${opt(FSHORT, x.focus)}</select>` : ''}</div>`).join('')}</div>`; }).join('')}</div>`;
};

R['keres-lap'] = () => {
  const sh = S.sheet, lim = {req:5, com:5, dec:3}, nm = {req:'5 kérés', com:'5 vállalás', dec:'3 nyitott döntés'}, tab = S.ui.kl;
  const hint = {req:'Egy mondat, igennel vagy nemmel megválaszolható, van határideje.', com:'Amit az IO ad cserébe.', dec:'Amit nem mi és nem az IT igazgató dönt el.'};
  const tabs = [['esetek','1. Esetek'],['asztalok','2. Három asztal'],['voros','3. Vörös csapat'],['lap','4. Kérés-lap']];
  const cards = TABLES.flatMap(t => S.tables[t.k].map(c => Object.assign({t:t.k}, c))), stars = cards.filter(c => c.star);
  const myV = cards.filter(c => c.votes.includes(S.me)).length;
  let b = '';
  if (tab === 'esetek') b = `<div class="frame"><div class="bar"><h2 class="eyebrow">7. pecsét · ahol idén elakadtunk</h2><span class="chip line">${S.blockers.filter(x => x.want.trim()).length} eset</span></div><div class="cols" style="--n:3">${S.blockers.filter(x => x.want.trim()).map(x => `<div class="it" data-l="4"><b>${esc(x.want)}</b><span>Elakadt: ${esc(x.block)}</span><small>Eredmény lett volna: ${esc(x.result)} · ${esc(P[x.who])}</small></div>`).join('')}</div>
      <p class="note" style="margin-top:14px"><b>A jó kérés szabálya.</b> Egy mondat, igennel vagy nemmel megválaszolható, van határideje, és kiderül belőle, mit kapunk tőle. Minden akadály mellé: mit kérnél pontosan, kitől, mikorra?</p></div>`;
  else if (tab === 'asztalok') b = `<div class="cols" style="--n:3">${TABLES.map((t, ti) => { const ns = S.tables[t.k].filter(c => c.star).length; return `<div class="frame"><div class="bar"><h2 class="eyebrow">${t.k} asztal · ${esc(t.n)}</h2><span class="chip ${ns === 3 ? 'good' : 'line'}">top ${ns} / 3</span></div><h3 style="margin:0 0 12px">${esc(t.q)}</h3><div class="col">
      ${S.tables[t.k].map(c => `<div class="it${c.by == null ? ' prop' : ''}${c.star ? ' hi' : ''}" data-l="${ti+1}"><span>${esc(c.text)}</span><small>${c.by == null ? 'kiinduló hipotézis' : esc(P[c.by])}</small><div class="mk"><button data-act="star" data-t="${t.k}" data-id="${c.id}" aria-pressed="${c.star}">★ az asztal top 3-a</button>${c.by === S.me || (isHost() && c.by != null) ? `<button data-act="card-del" data-t="${t.k}" data-id="${c.id}">Törlés</button>` : ''}</div></div>`).join('')}
      <form class="row" data-form="card" data-t="${t.k}" style="flex-wrap:nowrap"><input type="text" placeholder="Új kártya: mit kérnénk?" aria-label="Új kártya ${t.k === 'A' ? 'az' : 'a'} ${t.k} asztalra"><button class="btn small">Felvesz</button></form></div></div>`; }).join('')}</div>`;
  else if (tab === 'voros') b = `<div class="cols" style="--n:3">${ROLES.map((r, i) => `<div class="it" data-l="${[3,4,5][i]}"><b>${r[0]}</b><span class="mut">${r[1]}</span></div>`).join('')}</div>
    <div class="frame"><div class="bar"><h2 class="eyebrow">A csomag: az asztalok megjelölt kártyái</h2><span class="chip line">${stars.length} kártya</span></div><div class="cols" style="--n:3">${stars.map(c => `<div class="it" data-l="${'ABC'.indexOf(c.t)+1}"><span>${esc(c.text)}</span><small>${c.t} asztal</small></div>`).join('') || '<span class="mut">Az asztalok még nem jelöltek meg kártyát.</span>'}</div></div>
    <div class="frame"><div class="bar"><h2 class="eyebrow">Ellenvetések</h2><span class="chip line">${S.objs.filter(o => o.fate).length} / ${S.objs.length} kapott sorsot</span></div><div class="col">
      ${S.objs.map(o => `<div class="it" data-l="4"><span>${esc(o.text)}</span><small>${ROLES[o.role][0]}</small><div class="mk">${FATES.map(f => `<button data-act="fate" data-id="${o.id}" data-v="${f[0]}" aria-pressed="${o.fate === f[0]}"${dis(isHost())}>${f[1]}</button>`).join('')}</div></div>`).join('') || '<span class="mut">Amire nincs jó válasz, az ide kerül. Mindegyik sorsot kap: megválaszoljuk, vállalás lesz belőle, vagy nyitott döntés.</span>'}
      <form class="row" data-form="obj" style="flex-wrap:nowrap"><select id="objrole" style="width:auto" aria-label="Ki vetette fel">${opt(ROLES.map(r => r[0]), 0)}</select><input type="text" placeholder="Az ellenvetés egy mondatban" aria-label="Új ellenvetés"><button class="btn small">Felvesz</button></form></div></div>`;
  else b = `<div class="frame"><div class="bar"><h2 class="eyebrow">Szavazás a megjelölt kártyákról</h2><span class="chip ${myV < 2 ? 'warn' : 'good'}">${2 - myV} szavazatod maradt</span></div><div class="cols" style="--n:3">${stars.sort((a, c) => c.votes.length - a.votes.length).map(c => `<div class="it" data-l="${'ABC'.indexOf(c.t)+1}"><span>${esc(c.text)}</span><div class="row sp"><small>${c.t} asztal · ${c.votes.length} szavazat</small><span class="row"><button class="btn small" data-act="cvote" data-t="${c.t}" data-id="${c.id}" aria-pressed="${c.votes.includes(S.me)}"${dis(c.votes.includes(S.me) || myV < 2)}>Szavazok rá</button>${isHost() ? `<button class="btn small primary" data-act="to-sheet" data-k="req" data-text="${esc(c.text)}">Kérésnek jelölöm</button>` : ''}</span></div></div>`).join('') || '<span class="mut">Nincs megjelölt kártya.</span>'}</div></div>
    <div class="frame"><div class="bar"><span class="big">Kérés-lap</span><button class="btn" data-act="sheet-copy">Másolás szövegként</button></div>
      <div class="sheet">${['req','com','dec'].map((k, i) => `<div class="col"><div class="colh" data-l="${[1,3,5][i]}">${nm[k]}<small>${sh[k].length} / ${lim[k]}</small></div><small class="mut">${hint[k]}</small>${sh[k].map((x, j) => `<div class="it" data-l="${[1,3,5][i]}"><label class="f"><span><span class="sr">${nm[k]}, </span>${j+1}. sor</span><textarea data-sh="${k}" data-i="${j}" data-f="text"${dis(isHost())}>${esc(x.text)}</textarea></label>${k === 'dec' ? `<label class="f">Kin múlik<input type="text" data-sh="dec" data-i="${j}" data-f="who" value="${esc(x.who || '')}"${dis(isHost())}></label>` : ''}${isHost() ? `<div><button class="btn small" data-act="sheet-del" data-k="${k}" data-v="${j}">Levesz</button></div>` : ''}</div>`).join('') || '<small class="mut">Még üres.</small>'}${isHost() ? `<div><button class="btn small" data-act="sheet-add" data-k="${k}"${dis(sh[k].length < lim[k])}>+ Új sor</button></div>` : ''}</div>`).join('')}</div>
      <div class="cols" style="--n:2;margin-top:14px"><label class="f">Az első 90 nap: melyik MVP-n bizonyítanánk?<textarea id="first90"${dis(isHost())}>${esc(sh.first90)}</textarea></label><label class="f">A két gazda, akik egy héten belül letisztázzák<input type="text" id="owners" value="${esc(sh.owners)}"${dis(isHost())}></label></div>
      <div class="scroll-x" style="margin-top:14px"><table class="tbl"><thead><tr><th>Lépcső</th><th>Ki dönt</th><th>Milyen adat</th><th>Ki üzemeltet</th></tr></thead><tbody><tr><td>Ötlet → prototípus</td><td>IO</td><td>szintetikus vagy publikus</td><td>IO</td></tr><tr><td>Pilot a zónában</td><td>IO, a zónaszabályzat szerint</td><td>adatosztály szerint szabályozva</td><td>IO, lejárati dátummal</td></tr><tr><td>Átadás</td><td>INI és BI az átadási kapunál</td><td>éles</td><td>INI</td></tr></tbody></table></div>
      <p class="note" style="margin-top:12px"><b>Vitaalap.</b> A lépcsők és a hipotézis-kártyák kiinduló javaslatok: a csapat dolga megerősíteni, átírni vagy kidobni őket.</p></div>`;
  return head('Kérés-lap <em>az IT igazgatónak</em>', 'Négy lépés, mindegyik szűkít: esetekből kártyák, kártyákból csomag, a csomagból egy lap.') +
    `<div class="row">${tabs.map(t => `<button class="btn" data-act="kl" data-v="${t[0]}" aria-pressed="${tab === t[0]}">${t[1]}</button>`).join('')}</div>` + b;
};

R.piacter = () => {
  const ty = [['lead','Vezetném'],['pair','Társ lennék'],['fan','Szurkolok']], me = S.claims[S.me], shown = S.marketShown || S.phase === 'utana';
  const noLead = p => p === HOST || !PRE(p), ready = SUM.ready || 0;
  return head('Piactér: <em>ki mit visz?</em>', shown ? 'A zsetonok láthatók. Ahol nincs vezető vagy több is van, ott most egyeztetünk; a zsetonok áthelyezhetők.' : 'Hat kulcspont, három zseton fejenként. Mindenki csendben leteszi a sajátját; a többiek zsetonjai a felfedésig rejtve maradnak.') +
    `<div class="row sp"><span class="row"><span class="chip ${ready === NCORE() ? 'good' : 'warn'}">${ready} / ${NCORE()} ember tette le a zsetonjait</span>${S.me === HOST ? '<span class="chip line">A házigazda nem tesz le „vezetném” zsetont</span>' : noLead(S.me) ? '<span class="chip line">Az első napodon társ és szurkoló zsetont teszel le</span>' : ''}</span><span class="row">${isHost() && !shown ? `<button class="btn primary" data-act="market-show">Zsetonok felfedése</button>` : ''}${shown ? `<button class="btn" data-act="fc-copy">Fókuszkártyák másolása</button>` : ''}</span></div>
    <div class="stands">${POINTS.map((pt, i) => { const who = k => P.map((n, p) => S.claims[p][k] === i ? p : -1).filter(p => p >= 0 && (shown || p === S.me)), ld = who('lead'), mineHere = me.lead === i || me.pair === i || isHost();
      return `<div class="stand" data-l="${pt.l || ''}"><div class="row sp"><h3>${esc(pt.n)}</h3>${!shown ? '<span class="chip line">rejtve</span>' : ld.length === 0 ? '<span class="chip crit">nincs vezető</span>' : ld.length > 1 ? `<span class="chip warn">${ld.length} vezetné</span>` : '<span class="chip good">van gazdája</span>'}</div>
        ${ty.map(t => `<div class="tok"><b>${t[1]}</b><div class="row">${who(t[0]).map(p => `<span class="chip${p === S.me ? ' good' : ''}">${esc(P[p])}</span>`).join('') || '<small class="mut">–</small>'}</div></div>`).join('')}
        <div class="row">${ty.map(t => `<button class="btn small" data-act="claim" data-k="${t[0]}" data-v="${i}" aria-pressed="${me[t[0]] === i}"${dis(S.phase === 'nap' && !(noLead(S.me) && t[0] === 'lead'))}>${t[1]}</button>`).join('')}</div>
        ${shown ? `<details class="fc"${Object.values(S.fcards[i]).some(x => x) ? ' open' : ''}><summary>Fókuszkártya${mineHere ? '' : ' (a gazda és a társ tölti ki)'}</summary>${FCF.map(f => `<label class="f">${f[1]}<input type="text" data-fc="${i}" data-f="${f[0]}" value="${esc(S.fcards[i][f[0]])}"${dis(mineHere)}></label>`).join('')}</details>` : ''}</div>`; }).join('')}</div>`;
};

R.level = () => {
  const l = S.letters[S.me], n = SUM.letters || 0, due = Date.now() >= new Date(2027, 11, 1).getTime();
  return head('Levél <em>2027 decemberébe</em>', 'Írj egy rövid levelet a jövő decemberi önmagadnak. Senki nem látja, a házigazda sem; a következő évzárón nyílik meg.') +
    `<div class="frame"><div class="bar"><h2 class="eyebrow">${esc(P[S.me])} levele</h2><span class="chip line">${n} / ${NCORE()} levél lepecsételve</span></div>
      ${l.sealed && due ? `<p class="note"><b>Megnyílt.</b> Ezt írtad magadnak egy éve:</p><p style="white-space:pre-wrap;margin-top:12px;max-width:70ch">${esc(l.text)}</p>` : l.sealed ? `<div class="lock" style="padding-block:40px"><div class="ring">✓</div><div class="big">Lepecsételve</div><p class="mut">2027. december 1-jén nyílik meg, és akkor is csak te látod.</p></div>` : `<textarea id="letter" aria-label="A leveled 2027 decemberi önmagadnak" style="min-height:220px" placeholder="Kedves 2027 decemberi énem! Ma azt vállaltam, hogy…"${dis(S.phase === 'nap')}>${esc(l.text)}</textarea><div class="row sp" style="margin-top:12px"><small class="mut">Lepecsételés után nem módosítható.</small><button class="btn primary" data-act="letter-seal"${dis(S.phase === 'nap')}>Lepecsételem</button></div>`}</div>`;
};

function summaryText() {
  const top = S.succ.filter(s => !s.into && s.text.trim()).sort((a, b) => b.votes.length - a.votes.length).slice(0, 3), li = a => a.map((x, i) => (i+1) + '. ' + (x.text || x) + (x.who ? ' (kin múlik: ' + x.who + ')' : '')).join('\n') || '–';
  const own = POINTS.map((pt, i) => { const w = k => P.filter((_, p) => S.claims[p][k] === i).join(', ') || '–'; return pt.n + '\n  Gazda: ' + w('lead') + ' · Társ: ' + w('pair') + (S.fcards[i].first ? '\n  Első lépés: ' + S.fcards[i].first : ''); }).join('\n');
  return 'ÉVZÁRÓ ÉS TERVEZŐNAP – ÖSSZEFOGLALÓ\n\n2026 három mondatban:\n' + (S.three || '–') + '\n\nAz év három közös sikere:\n' + li(top) + '\n\nKÉRÉS-LAP\nKérések:\n' + li(S.sheet.req) + '\nVállalások:\n' + li(S.sheet.com) + '\nNyitott döntések:\n' + li(S.sheet.dec) + '\nAz első 90 nap: ' + (S.sheet.first90 || '–') + '\nGazdák: ' + (S.sheet.owners || '–') + '\n\nFÓKUSZGAZDÁK\n' + own + '\n\nKi, mit, mikorra:\n' + li(S.todo) + '\n\nParkoló:\n' + li(S.parking);
}
R.osszefoglalo = () => {
  const top = S.succ.filter(s => !s.into && s.text.trim()).sort((a, b) => b.votes.length - a.votes.length).slice(0, 3), sh = S.sheet;
  const li = (a0, f) => { const a = a0.filter(x => String(x.text == null ? x : x.text).trim()); return a.length ? a.map(x => `<li>${esc(f ? f(x) : x)}</li>`).join('') : '<li class="mut">Még nincs rögzítve.</li>'; };
  const who = (i, k) => P.filter((_, p) => S.claims[p][k] === i).join(', ') || '–';
  return head('A nap egy oldalon', 'Ami a napon megszületett, egy helyen. Másnap ez megy ki a csapatnak.') +
    `<div class="frame sum"><div class="row sp"><h2 class="eyebrow">Összefoglaló</h2><div class="row"><button class="btn primary" data-act="print" data-v="sheet">Kérés-lap nyomtatása</button><button class="btn" data-act="print" data-v="cards">Fókuszkártyák nyomtatása</button><button class="btn" data-act="print" data-v="all">Teljes összefoglaló nyomtatása</button><button class="btn" data-act="export" data-v="all">Összefoglaló letöltése</button>${S.phase === 'utana' && isHost() ? `<button class="btn" data-act="export" data-v="archive" title="Mindenki válaszai egy fájlban. A köszönetek és a levelek nincsenek benne.">Minden válasz letöltése</button>` : ''}<button class="btn" data-act="sum-copy">Másolás szövegként</button></div></div>
      <p class="mut noprint" style="font-size:.86rem">A nyomtatási ablakban a „Mentés PDF-ként” célt választva PDF-fájlt kapsz.</p>
      <section><h2>2026 három mondatban</h2><p>${esc(S.three) || '<span class="mut">Még nincs rögzítve.</span>'}</p></section>
      <section><h2>Az év három közös sikere</h2><ol>${li(top, x => x.text)}</ol></section>
      <section><h2>Kérés-lap az IT igazgatónak</h2><div class="sheet"><div><b>Kérések</b><ol>${li(sh.req, x => x.text)}</ol></div><div><b>Vállalások</b><ol>${li(sh.com, x => x.text)}</ol></div><div><b>Nyitott döntések</b><ol>${li(sh.dec, x => x.text + (x.who ? ' (kin múlik: ' + x.who + ')' : ''))}</ol></div></div>
        <p style="margin-top:10px"><b>Az első 90 nap:</b> ${esc(sh.first90) || '–'} · <b>Gazdák:</b> ${esc(sh.owners) || '–'}</p></section>
      <section><h2>Fókuszgazdák</h2><div class="scroll-x"><table class="tbl"><thead><tr><th>Kulcspont</th><th>Gazda</th><th>Társ</th><th>Első lépés március 31-ig</th></tr></thead><tbody>${POINTS.map((pt, i) => `<tr><td>${esc(pt.n)}</td><td>${esc(who(i, 'lead'))}</td><td>${esc(who(i, 'pair'))}</td><td>${esc(S.fcards[i].first) || '–'}</td></tr>`).join('')}</tbody></table></div></section>
      <div class="cols" style="--n:2"><section><h2>Ki, mit, mikorra</h2><ul>${li(S.todo)}</ul></section><section><h2>Parkoló</h2><ul>${li(S.parking)}</ul></section></div></div>`;
};


/* ---- bejövő sorok tisztítása ----
   Más résztvevő sora nem megbízható: az adatbázis csak azt ellenőrzi, ki írhat hova, a tartalom alakját nem.
   Minden mezőt a várt típusra és értékkészletre szorítunk, mielőtt a felületre kerülne; ami nem illik, kimarad. */
const cT = (v, n) => typeof v === 'string' ? v.slice(0, n || 2000) : '';
const cN = (v, lo, hi, d) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d;
const cId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : null;
const cP = v => typeof v === 'string' && ix(v) >= 0 ? v : null;
const cA = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
const cO = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const cTs = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0;
const cMap = (o, n, f) => { const r = {}; Object.keys(cO(o)).slice(0, n).forEach(k => { if (cId(k)) { const v = f(o[k]); if (v != null) r[k] = v; } }); return r; };
const CLEAN = {
  fill: (d, key) => key === '1' ? {done:!!d.done, entries:cA(d.entries, 60).map(cO).map(e => ({id:cId(e.id), text:cT(e.text, 300), focus:cN(e.focus, 0, 5, 0), q:cN(e.q, 0, 4, 3), with:cA(e.with, 12).map(cP).filter(Boolean)})).filter(e => e.id), redo:cA(d.redo, 3).map(x => cT(x, 200))}
    : key === '2' ? {done:!!d.done, favs:cMap(d.favs, 60, v => cT(v, 1000))}
    : key === '3' ? {done:!!d.done, text:cT(d.text), type:d.type === 'soft' ? 'soft' : 'hard'}
    : key === '5' ? {done:!!d.done, wishes:cA(d.wishes, 5).map(cO).map(w => ({id:cId(w.id), text:cT(w.text, 300), focus:cN(w.focus, 0, 5, 0), role:w.role === 'lead' ? 'lead' : 'join'}))}
    : key === '6' ? {done:!!d.done, visions:cA(d.visions, 3).map(x => cT(x, 1000))}
    : key === 'n' ? {done:!!d.done, grow:cT(d.grow, 1000), expect:cT(d.expect, 1000)}
    : key === '7' ? {done:!!d.done, none:!!d.none, blockers:cA(d.blockers, 3).map(cO).map(b => ({id:cId(b.id), want:cT(b.want, 1000), block:cT(b.block, 1000), result:cT(b.result, 1000)})).filter(b => b.id)}
    : null,
  kudos: d => ({text:cT(d.text)}),
  mark: d => ({m:cMap(d.m, 600, v => [0, 1, 2].filter(i => cA(v, 3).includes(i)))}),
  vote: d => { let left = 3; return {v:cMap(d.v, 20, v => { const n = Math.min(cN(v, 0, 3, 0), left); left -= n; return n || null; })}; },   /* személyenként összesen három szavazat, akármit küld a kliens */
  tip: d => ({g:cP(d.g)}),
  cvote: d => ({ids:cA(d.ids, 60).map(cId).filter(Boolean)}),
  word: d => ({a:cT(d.a, 24), b:cT(d.b, 24)}),
  card: d => ({t:TABLES.some(t => t.k === d.t) ? d.t : null, text:cT(d.text, 600), by:d.by == null ? null : cP(d.by), star:!!d.star, ts:cTs(d.ts)}),
  obj: d => ({text:cT(d.text, 600), role:cN(d.role, 0, ROLES.length - 1, 0), fate:FATES.some(f => f[0] === d.fate) ? d.fate : null, ts:cTs(d.ts)}),
  claim: d => ({lead:cN(d.lead, 0, POINTS.length - 1, null), pair:cN(d.pair, 0, POINTS.length - 1, null), fan:cN(d.fan, 0, POINTS.length - 1, null)}),
  fcard: d => ({how:cT(d.how), first:cT(d.first), sign:cT(d.sign), need:cT(d.need), not:cT(d.not)}),
  letter: d => ({text:cT(d.text, 20000), sealed:!!d.sealed}),
  wish: (d, key) => key === 'w' ? {text:cT(d.text, 200)} : null,     /* nem kötelező: kívánság a csapat fájára */
  lead: (d, key) => key === 'm' ? {text:cT(d.text, 800)} : null      /* nem kötelező: vendég üzenete a csapatnak */
};
/* a közös állapotot csak a házigazda írhatja; ettől még ne tudjon egy hibás vagy rosszindulatú állapot kódot futtatni vagy összeomlást okozni */
function cleanState(d) {
  d = cO(d); const g = cO(d.guess), sh = cO(d.sheet), tm = cO(d.timer), dr = cO(d.draw), draw = {};
  const flags = o => cMap(o, 400, v => v ? true : null), byP = (o, f) => { const r = {}; Object.keys(cO(o)).forEach(k => { if (cP(k)) { const v = f(o[k]); if (v != null) r[k] = v; } }); return r; };
  const rows = (l, n) => cA(l, n).map(cO).map(x => ({text:cT(x.text, 600), who:cT(x.who, 120)}));
  DRAWS.forEach(x => { const g2 = cA(dr[x.k], 10).map(m => cA(m, 10).map(cP).filter(Boolean)).filter(m => m.length); if (g2.length) draw[x.k] = g2; });
  return {phase:['kitoltes', 'lezarva', 'nap', 'utana'].includes(d.phase) ? d.phase : 'kitoltes', block:cN(d.block, 0, AGENDA.length - 1, 0), vote:['merge', 'vote', 'closed'].includes(d.vote) ? d.vote : 'merge',
    marketShown:!!d.marketShown, wishShown:!!d.wishShown, leadShown:!!d.leadShown, three:cT(d.three, 600), seals:SEALS.map((_, i) => { const x = cO(cA(d.seals, 7)[i]); return {open:!!x.open, at:cTs(x.at) || null}; }),
    reopen:byP(d.reopen, v => v ? true : null), env:byP(d.env, v => cN(v, 0, 20, null)), envSel:cP(d.envSel), guess:{i:cN(g.i, 0, 500, 0), shown:flags(g.shown)},
    merged:cMap(d.merged, 60, cId), hi:flags(d.hi), wishFocus:cMap(d.wishFocus, 200, v => cN(v, 0, 5, null)),
    sheet:{req:rows(sh.req, 5), com:rows(sh.com, 5), dec:rows(sh.dec, 3), first90:cT(sh.first90, 1000), owners:cT(sh.owners, 300)},
    parking:cA(d.parking, 100).map(x => cT(x, 400)), todo:cA(d.todo, 100).map(x => cT(x, 400)), timer:cTs(tm.end) ? {end:tm.end, label:cT(tm.label, 120)} : null, draw};
}
function cleanDocs(docs) {
  return cA(docs, 5000).map(d => {
    if (!d || typeof d.kind !== 'string') return null;
    if (d.kind === 'state') return d.owner === '-' && d.key === 'main' ? {kind:'state', owner:'-', key:'main', data:cleanState(d.data)} : null;
    const f = CLEAN[d.kind]; if (!f || !cId(d.key) || !(d.owner === '-' || cP(d.owner))) return null;
    const data = f(cO(d.data), d.key); return data ? {kind:d.kind, owner:d.owner, key:d.key, data} : null;
  }).filter(Boolean);
}

/* ---- a szerver dokumentumaiból az S állapot ---- */
function build(docs, prev) {
  docs = cleanDocs(docs);
  const D = {}; docs.forEach(d => { (D[d.kind] = D[d.kind] || []).push(d); });
  const one = (k, o, key) => { const r = (D[k] || []).find(d => d.owner === o && d.key === key); return r ? r.data : null; };
  const st = Object.assign(Backend.initialState(), one('state', '-', 'main') || {}), me = ix(ME.id), pf = PF();
  const entries = [], succ = [], kudos = [], wishes = [], visions = [], blockers = [], redo = [], noBlock = P.map(() => false), mini = P.map(() => ({grow:'', expect:''}));
  const addWishes = (p, id, f5) => { for (let j = 0; j < 5; j++) { const w = (f5 && f5.wishes && f5.wishes[j]) || {}, wid = 'w_' + id + '_' + j, f0 = w.focus || 0, o = (st.wishFocus || {})[wid]; wishes.push({id:wid, who:p, text:w.text || '', f0, focus:o == null ? f0 : o, role:w.role || 'join'}); } };
  const getters = P.map((_, i) => i).filter(FILLS);   /* akik borítékot kapnak: a kitöltők és az új kolléga */
  pf.forEach(p => {
    const id = pid(p), f1 = one('fill', id, '1'), f2 = one('fill', id, '2'), f3 = one('fill', id, '3'), f5 = one('fill', id, '5'), f6 = one('fill', id, '6'), f7 = one('fill', id, '7');
    ((f1 && f1.entries) || []).forEach(e => entries.push({id:e.id, who:p, text:e.text || '', focus:e.focus || 0, q:e.q == null ? 3 : e.q, with:(e.with || []).map(ix).filter(i => i >= 0), fav:!!(f2 && f2.favs && e.id in f2.favs), why:(f2 && f2.favs && f2.favs[e.id]) || '', mk:[[],[],[]]}));
    for (let j = 0; j < 3; j++) redo.push({id:'r_' + id + '_' + j, who:p, text:(f1 && f1.redo && f1.redo[j]) || ''});   /* nem kötelező: amit utólag másképp csinálnék */
    succ.push({id:'s_' + id, who:p, text:(f3 && f3.text) || '', type:(f3 && f3.type) || 'hard', into:(st.merged || {})['s_' + id] || null, votes:[]});
    getters.forEach(t => { if (t !== p) { const k = one('kudos', id, pid(t)); kudos.push({id:'k' + p + '_' + t, from:p, to:t, text:(k && k.text) || ''}); } });
    addWishes(p, id, f5);
    for (let l = 0; l < 3; l++) visions.push({id:'v_' + id + '_' + l, who:p, level:l, text:(f6 && f6.visions && f6.visions[l]) || '', hi:!!(st.hi || {})['v_' + id + '_' + l]});
    ((f7 && f7.blockers) || []).forEach(b => blockers.push({id:b.id, who:p, want:b.want || '', block:b.block || '', result:b.result || ''}));
    noBlock[p] = !!(f7 && f7.none);
  });
  P.forEach((_, p) => { if (!MINI(p)) return; const id = pid(p), fn = one('fill', id, 'n'); addWishes(p, id, one('fill', id, '5')); mini[p] = {grow:(fn && fn.grow) || '', expect:(fn && fn.expect) || ''}; });
  (D.mark || []).forEach(d => { const p = ix(d.owner); Object.keys(d.data.m || {}).forEach(eid => { const e = entries.find(x => x.id === eid); if (e) d.data.m[eid].forEach(mi => e.mk[mi].push(p)); }); });
  (D.vote || []).forEach(d => { const p = ix(d.owner); Object.keys(d.data.v || {}).forEach(sid => { const s = succ.find(x => x.id === sid); if (s) for (let i = 0; i < d.data.v[sid]; i++) s.votes.push(p); }); });
  const tips = {}; (D.tip || []).forEach(d => { if (d.data.g) tips[d.key + '_' + ix(d.owner)] = ix(d.data.g); });
  const tables = {}; TABLES.forEach(t => tables[t.k] = []);
  (D.card || []).slice().sort((a, b) => (a.data.ts || 0) - (b.data.ts || 0) || (a.key < b.key ? -1 : 1)).forEach(d => { if (tables[d.data.t]) tables[d.data.t].push({id:d.key, text:d.data.text || '', by:d.data.by == null ? null : ix(d.data.by), star:!!d.data.star, ts:d.data.ts || 0, votes:[]}); });
  (D.cvote || []).forEach(d => { const p = ix(d.owner); (d.data.ids || []).forEach(cid => TABLES.forEach(t => { const c = tables[t.k].find(x => x.id === cid); if (c) c.votes.push(p); })); });
  const objs = (D.obj || []).slice().sort((a, b) => (a.data.ts || 0) - (b.data.ts || 0)).map(d => ({id:d.key, text:d.data.text || '', role:d.data.role || 0, fate:d.data.fate || null, ts:d.data.ts || 0}));
  const host = !!ME.is_host;
  return {me, role:host ? 'hazigazda' : 'resztvevo', phase:st.phase, step:prev ? prev.step : 1, block:st.block, seals:st.seals, reopen:P.map((_, p) => !!(st.reopen || {})[pid(p)]),
    entries, succ, kudos, wishes, visions, blockers, redo, noBlock, mini,
    words:P.map((_, p) => Object.assign({a:'', b:''}, one('word', pid(p), 'main'))),
    guess:{i:(st.guess || {}).i || 0, shown:(st.guess || {}).shown || {}, tips}, vote:st.vote, three:st.three || '',
    env:P.map((_, p) => (st.env || {})[pid(p)] || 0),
    /* a napon mindenki a házigazda által megnyitott borítékot látja; utána ki-ki a sajátját */
    envSel:st.phase === 'nap' && !host ? (st.envSel == null ? null : ix(st.envSel)) : prev ? prev.envSel : (st.phase === 'utana' && FILLS(me) ? me : null),
    tables, objs, sheet:Object.assign({req:[], com:[], dec:[], first90:'', owners:''}, st.sheet),
    claims:P.map((_, p) => Object.assign({lead:null, pair:null, fan:null}, one('claim', pid(p), 'main'))), marketShown:!!st.marketShown,
    xwish:P.map((_, p) => (one('wish', pid(p), 'w') || {}).text || ''), xlead:P.map((_, p) => (one('lead', pid(p), 'm') || {}).text || ''), wishShown:!!st.wishShown, leadShown:!!st.leadShown,
    fcards:POINTS.map((_, i) => Object.assign({how:'', first:'', sign:'', need:'', not:''}, one('fcard', '-', String(i)))),
    letters:P.map((_, p) => Object.assign({text:'', sealed:false}, p === me ? one('letter', ME.id, 'main') : null)),
    parking:st.parking || [], todo:st.todo || [], timer:st.timer || null, draw:st.draw || {},
    ui:prev ? prev.ui : {fp:-1, ff:-1, sel:[], kl:'esetek', stage:false}};
}

/* ---- az S-ből azok a dokumentumok, amelyeket ez a felhasználó írhat ---- */
function toDocs(s) {
  const out = {}, me = s.me, id = pid(me), put = (kind, owner, key, data) => { out[kind + '|' + owner + '|' + key] = {kind, owner, key, data}; };
  if (PRE(me)) {
    const mine = s.entries.filter(e => e.who === me), favs = {}; mine.filter(e => e.fav).forEach(e => { favs[e.id] = e.why || ''; });
    const sc = s.succ.find(x => x.who === me), ws = s.wishes.filter(w => w.who === me), vs = s.visions.filter(v => v.who === me), bs = s.blockers.filter(b => b.who === me), open6 = s.phase === 'utana' || s.seals[5].open;
    put('fill', id, '1', {done:mine.some(e => e.text.trim()), entries:mine.map(e => ({id:e.id, text:e.text, focus:e.focus, q:e.q, with:e.with.map(pid)})), redo:s.redo.filter(r => r.who === me).map(r => r.text)});
    put('fill', id, '2', {done:mine.some(favOk), favs});
    put('fill', id, '3', {done:!!sc.text.trim(), text:sc.text, type:sc.type});
    put('fill', id, '5', {done:ws.filter(w => w.text.trim()).length === 5, wishes:ws.map(w => ({id:w.id, text:w.text, focus:open6 ? w.f0 : w.focus, role:w.role}))});
    put('fill', id, '6', {done:vs.filter(v => v.level < 2 && v.text.trim()).length === 2, visions:vs.map(v => v.text)});
    put('fill', id, '7', {done:s.noBlock[me] || bs.some(b => b.want.trim()), none:!!s.noBlock[me], blockers:bs.map(b => ({id:b.id, want:b.want, block:b.block, result:b.result}))});
    s.kudos.filter(k => k.from === me && (k.text.trim() || BASE['kudos|' + id + '|' + pid(k.to)])).forEach(k => put('kudos', id, pid(k.to), {text:k.text.trim() ? k.text : ''}));   /* kiürített köszönetet nem törlünk, csak üresre írunk: a törlés eseménye az élő csatornán elárulná, ki kinek írt */
    const v = {}; s.succ.forEach(x => { const n = x.votes.filter(p => p === me).length; if (n) v[x.id] = n; }); put('vote', id, 'main', {v});
  }
  if (MINI(me)) {
    const ws = s.wishes.filter(w => w.who === me), m = s.mini[me], open6 = s.phase === 'utana' || s.seals[5].open;
    put('fill', id, '5', {done:ws.filter(w => w.text.trim()).length === 5, wishes:ws.map(w => ({id:w.id, text:w.text, focus:open6 ? w.f0 : w.focus, role:'join'}))});
    put('fill', id, 'n', {done:!!(m.grow.trim() && m.expect.trim()), grow:m.grow, expect:m.expect});
  }
  Object.keys(s.guess.tips).forEach(k => { const i = k.lastIndexOf('_'); if (+k.slice(i + 1) === me && s.guess.tips[k] >= 0) put('tip', id, k.slice(0, i), {g:pid(s.guess.tips[k])}); });
  const m = {}; s.entries.forEach(e => { const l = [0, 1, 2].filter(mi => e.mk[mi].includes(me)); if (l.length) m[e.id] = l; }); put('mark', id, 'main', {m});
  const cards = TABLES.flatMap(t => s.tables[t.k].map(c => Object.assign({t:t.k}, c)));
  put('cvote', id, 'main', {ids:cards.filter(c => c.votes.includes(me)).map(c => c.id)});
  put('claim', id, 'main', s.claims[me]); put('word', id, 'main', s.words[me]); put('letter', id, 'main', s.letters[me]);
  cards.forEach(c => put('card', '-', c.id, {t:c.t, text:c.text, by:c.by == null ? null : pid(c.by), star:c.star, ts:c.ts || 0}));
  s.objs.forEach(o => put('obj', '-', o.id, {text:o.text, role:o.role, fate:o.fate, ts:o.ts || 0}));
  s.fcards.forEach((f, i) => put('fcard', '-', String(i), f));
  /* a nem kötelező extrák: csak ott kerülnek a saját sorok közé, ahol az adatbázis már ismeri őket (XON). Megnyitás után is itt maradnak változatlanul:
     ha kimaradnának, a mentés törlésnek venné a hiányukat. Üres szövegű sort nem hozunk létre, amíg valaki nem írt bele. */
  if (XON()) { const kw = 'wish|' + id + '|w', kl = 'lead|' + id + '|m'; if (s.xwish[me] || BASE[kw]) put('wish', id, 'w', {text:s.xwish[me]}); if (GUEST(me) && (s.xlead[me] || BASE[kl])) put('lead', id, 'm', {text:s.xlead[me]}); }
  if (ME.is_host) {
    const map = (arr, f) => { const o = {}; arr.forEach((x, p) => { const v = f(x); if (v) o[pid(p)] = v; }); return o; };
    const merged = {}, hi = {}, wf = {}, open6 = s.phase === 'utana' || s.seals[5].open;
    s.succ.forEach(x => { if (x.into) merged[x.id] = x.into; }); s.visions.forEach(x => { if (x.hi) hi[x.id] = true; });
    if (open6) s.wishes.forEach(w => { if (w.focus !== w.f0) wf[w.id] = w.focus; });
    put('state', '-', 'main', {phase:s.phase, block:s.block, vote:s.vote, marketShown:s.marketShown, wishShown:s.wishShown, leadShown:s.leadShown, three:s.three, seals:s.seals, reopen:map(s.reopen, x => x), env:map(s.env, x => x), envSel:s.envSel == null ? null : pid(s.envSel),
      guess:{i:s.guess.i, shown:s.guess.shown}, merged, hi, wishFocus:wf, sheet:s.sheet, parking:s.parking, todo:s.todo, timer:s.timer, draw:s.draw});
  }
  return out;
}

/* ---- mentés és frissítés ---- */
let pushT = null, pending = false, busy = false, again = false, stale = false, want = false;
const J = x => JSON.stringify(x), clone = x => JSON.parse(J(x));   /* a BASE másolat: az S későbbi módosítása ne írja át */
function save(ms) { if (!S) return; pending = true; clearTimeout(pushT); pushT = setTimeout(push, ms == null ? 60 : ms); }
async function push() {
  if (busy) { again = true; return; }
  const now = toDocs(S), sent = clone(now), ch = [];
  Object.keys(now).forEach(k => { if (!BASE[k] || J(BASE[k].data) !== J(now[k].data)) ch.push(sent[k]); });
  Object.keys(BASE).forEach(k => { if (!now[k]) ch.push(Object.assign({}, BASE[k], {data:null})); });
  pending = false;
  if (!ch.length) { if (want) { want = false; refresh(); } return; }
  busy = true;
  try {
    const r = await BE.write(ch); BASE = sent;
    const sv = $('#saved'); if (sv) sv.textContent = 'Mentve ' + new Date().toLocaleTimeString('hu-HU', {hour:'2-digit', minute:'2-digit'});
    if (r.rejected) toast('Ezt most nem lehetett menteni: ez a rész már le van zárva.');
    busy = false;
    if (again) { again = false; save(200); } else await refresh(!!r.rejected);
  } catch (e) { busy = false; pending = true; toast('Nincs kapcsolat, a mentést újrapróbálom.'); clearTimeout(pushT); pushT = setTimeout(push, 3000); }
}
const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.closest('#app')); };
async function refresh(force) {
  if (!ME) return;
  if ((pending || busy) && !force) { want = true; return; }
  let r; try { r = await BE.load(); } catch (e) { return; }
  if ((pending || busy) && !force) { want = true; return; }      /* közben helyi módosítás történt: az a frissebb */
  const was = S ? S.seals.map(x => x.open) : null, wasV = S ? S.vote : null, wasP = S ? S.phase : null, raw = J(r.docs.map(d => [d.kind, d.owner, d.key, d.data]).sort((x, y) => (x.slice(0, 3).join('|') < y.slice(0, 3).join('|') ? -1 : 1))) + J(r.sum), same = S && raw === refresh.raw;
  refresh.raw = raw; SUM = r.sum || {}; S = build(r.docs, S); BASE = clone(toDocs(S));
  if (wasV && ((wasV !== 'closed' && S.vote === 'closed') || (wasP === 'nap' && S.phase === 'utana'))) FX.burst(160);   /* kihirdetés és a nap zárása: ünneplés mindenkinél */
  if (was && S.phase === 'nap') S.seals.forEach((x, i) => { if (x.open && !was[i] && !$('#cer').classList.contains('on')) opened(i + 1); });
  if (!force && same) return;
  if (typing() && !force) { stale = true; chrome(); return; }      /* gépelés közben nem rajzolunk újra */
  const el = document.activeElement, sig = el && el.dataset && el.dataset.act ? sigOf(el) : null;
  render(); refocus(sig);
}
document.addEventListener('focusout', () => { if (stale) setTimeout(() => { if (stale && !typing()) { stale = false; render(); } }, 80); });
/* másnál feltört pecsét: rövid jelzés, és ha a kezdőlapon vagy a zárt nézeten áll, átviszi az új nézetre */
function opened(n) {
  const s = SEALS[n-1], el = $('#cer'), v = view();
  if (isHost()) return;
  if (v.id !== 'kezdolap' && v.seal !== n) return toast(n + '. pecsét feltörve: ' + s.name);
  el.classList.add('on', 'done'); el.innerHTML = `<div><span>${n}. pecsét feltörve</span><div class="cring"><em>${esc(s.name)}</em></div></div>`; FX.burst();
  setTimeout(() => { el.classList.remove('on', 'done'); el.innerHTML = ''; if (location.hash !== '#' + s.view) location.hash = '#' + s.view; else render(); }, RM ? 600 : 1500);
}

/* ---- indulás, belépés ---- */
function joinScreen(err) {
  $('#nav').innerHTML = ''; $('#who').innerHTML = ''; $('#proto').innerHTML = '';
  $('#app').innerHTML = xhero() + head('Előre megírjuk. <em>Együtt nyitjuk ki.</em>', 'Ide a személyes belépőlinkeddel jutsz be, amelyet a meghívóban kaptál.').replace('class="vh"', 'class="vh home"') +
    `<div class="frame" style="max-width:560px"><h2 class="eyebrow">Belépés</h2>${err ? `<p class="note" role="alert" style="margin-top:10px"><b>Ez a kód nem érvényes.</b> Másold be újra a meghívóból, vagy kérj új linket a házigazdától.</p>` : ''}
      <form data-form="join" class="col" style="margin-top:12px"><label class="f">Belépőkód<input type="text" id="code" autocomplete="off" spellcheck="false" placeholder="A link #join= utáni része"></label><div><button class="btn primary">Belépek</button></div></form>
      <p class="mut" style="margin-top:12px">A kód a nevedhez tartozik: ne add tovább. Ha másik eszközön is megnyitnád, ugyanazt a linket használd.</p></div>`;
}
function fatal(e) { $('#app').innerHTML = `<div class="lock"><div class="big">Az alkalmazás most nem érhető el</div><p style="color:var(--fg-2);max-width:56ch">Nem sikerült kapcsolódni az adatbázishoz. Ellenőrizd az internetkapcsolatot, és töltsd újra az oldalt. Ha így is ezt látod, szólj a házigazdának.</p><p class="mut">${esc(e && e.message || e)}</p></div>`; }
async function boot(code) {
  try {
    const m = code ? [0, code] : location.hash.match(/^#join=(.+)$/);
    let r = await BE.init(), bad = false;
    if (m) { const me = await BE.join(decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search + '#kezdolap'); if (me) r = await BE.init(); else bad = true; }
    if (!r.me || bad) return joinScreen(bad);
    ME = r.me; PEOPLE = r.people; P = PEOPLE.map(p => p.name); HOST = PEOPLE.findIndex(p => p.is_host); S = null;
    $('#foot').textContent = DEMO ? 'Demó mód: nincs adatbázis beállítva. Minden tétel, üzenet és szavazat mintaadat, a nevekhez rendelt szövegek kitaláltak; az állapot csak ebben a böngészőben él.' : 'Időkapszula 2026 · Innovációs Osztály. A beírt szövegek munkacím szintűek: bizalmas üzleti részlet és játékosadat ne kerüljön bele.';
    await refresh(true);
    if (!boot.sub) { boot.sub = true; BE.subscribe(() => refresh()); }
  } catch (e) { fatal(e); }
}

/* ---- render ---- */
function render() {
  if (!S) return;
  sealWatch();
  chrome();
  const v = view();
  $('#app').innerHTML = (v.host || viewOpen(v)) ? R[v.id]() : locked(v);
  tick(); save();
}
function tick() {
  const el = $('#timer'), top = $('#ttop');
  if (!S) return;
  if (!S.timer) { if (el) { el.textContent = '--:--'; el.classList.remove('end'); } top.hidden = true; return; }
  const left = Math.round((S.timer.end - Date.now()) / 1000), a = Math.abs(left), t = (left < 0 ? '+' : '') + String(Math.floor(a/60)).padStart(2, '0') + ':' + String(a%60).padStart(2, '0');
  if (el) { el.textContent = t; el.classList.toggle('end', left < 0); }
  top.hidden = false; top.textContent = t; top.title = S.timer.label; top.classList.toggle('end', left < 0);
}
setInterval(tick, 1000);
/* a pecséttörés látványa: megremeg, megreped, a két fele szétcsúszik, konfetti. Csak rajzol, az állapothoz nem nyúl. */
let cerBusy = false, sealSeen = null;
const crackHtml = (n, cls, top, big) => `<div class="crack ${cls}"><span>${top}</span>${big ? `<b class="cnt">${big}</b>` : ''}${wax(n, cls.includes('open') ? 'open' : 'closed', 'xl')}<em>${esc(SEALS[n-1].name)}</em></div>`;
function crack(n, after) {
  const el = $('#cer'); cerBusy = true;
  const end = () => { el.classList.remove('on', 'done'); el.innerHTML = ''; cerBusy = false; if (after) after(); };
  el.classList.add('on');
  if (RM) { el.innerHTML = crackHtml(n, 'open fade', `${n}. pecsét feltörve`); return setTimeout(end, 700); }
  el.innerHTML = crackHtml(n, 'shake', `${n}. pecsét`);
  setTimeout(() => { el.innerHTML = crackHtml(n, 'open split', `${n}. pecsét feltörve`); FX.burst(); SND.bell(); }, 650);
  setTimeout(end, 1900);
}
/* aki nézi, annál is lejátszódik, amikor a házigazda feltör egy pecsétet */
const sealWatch = () => { const now = S.seals.map(x => !!x.open); if (sealSeen && !cerBusy && S.phase === 'nap') { const i = now.findIndex((o, k) => o && !sealSeen[k]); if (i >= 0) crack(i + 1); } sealSeen = now; };
function ceremony(n) {
  const s = SEALS[n-1], el = $('#cer');
  const fin = () => { S.seals[n-1].open = true; S.seals[n-1].at = Date.now(); if (sealSeen) sealSeen[n-1] = true; cerBusy = true; save(0); crack(n, () => { location.hash = '#' + s.view; render(); }); };
  if (RM || !S.ui.stage) return fin();
  /* kivetítő módban előbb teljes képernyős visszaszámlálás */
  let c = 3; el.classList.add('on'); cerBusy = true;
  (function step() { if (c === 0) return fin(); el.innerHTML = crackHtml(n, 'count', `${n}. pecsét`, c); c--; setTimeout(step, 800); })();
}

/* ---- műveletek ---- */
/* egy ember lapja: amit beírt, és (ha kérjük) amit a többiek írtak neki. A nyomtatás, a letöltés és az archívum is ebből dolgozik. */
const personHtml = (me, withKudos) => { const ks = withKudos ? kudosFor(me) : [], own = S.entries.filter(e => e.who === me && e.text.trim()), fv = own.filter(favOk), sc = S.succ.find(x => x.who === me), ws = S.wishes.filter(w => w.who === me && w.text.trim()), vs = S.visions.filter(v => v.who === me && v.text.trim()), m = S.mini[me];
      const sec = (l, h, body) => body ? `<section data-l="${l}"><h2>${h}</h2>${body}</section>` : '', ul = a => a.length ? '<ul>' + a.join('') + '</ul>' : '';
      return `<div class="pr-mine"><header>${av(me, 'xl')}<div><small>Időkapszula 2026 · Innovációs Osztály</small><h1>${esc(P[me])} lapja</h1></div></header>` +
        sec(5, MINI(me) ? 'Így üdvözöltek a többiek' : 'Amit a többiek írtak neked', ks.map(k => `<blockquote>„${esc(k.text)}”<cite>${esc(P[k.from])}</cite></blockquote>`).join('')) +
        sec(1, 'Mivel foglalkoztam 2026-ban', ul(own.map(e => `<li>${esc(e.text)} <em>(${esc(QS[e.q])} · ${esc(FSHORT[e.focus])})</em></li>`))) +
        sec(2, 'A kedvenceim, és hogy miért', ul(fv.map(e => `<li><b>${esc(e.text)}</b> – ${esc(e.why)}</li>`))) +
        sec(3, 'Az év közös sikere szerintem', sc && sc.text.trim() ? `<p>${esc(sc.text)}</p>` : '') +
        sec(4, MINI(me) ? 'Amivel szívesen foglalkoznék' : 'Öt dolog 2027-re', ul(ws.map(w => `<li>${esc(w.text)} <em>(${esc(FSHORT[w.focus])}${w.role === 'lead' ? ' · vezetném' : ''})</em></li>`))) +
        sec(5, 'Akkor lennék elégedett 2027 végén, ha…', ul(vs.map(v => `<li><em>${['Én', 'A csapat', 'A cég'][v.level]}:</em> ${esc(v.text)}</li>`))) +
        (MINI(me) ? sec(2, 'Amiben fejlődni szeretnék', m.grow.trim() ? `<p>${esc(m.grow)}</p>` : '') + sec(4, 'Amit a csapattól és a cégtől várok', m.expect.trim() ? `<p>${esc(m.expect)}</p>` : '') : '') +
        sec(1, 'Amit utólag másképp csinálnék', ul(S.redo.filter(r => r.who === me && r.text.trim()).map(r => `<li>${esc(r.text)}</li>`))) +
        sec(4, 'Ami az IT-ben akadályoz', ul(S.blockers.filter(b => b.who === me && (b.want.trim() || b.block.trim() || b.result.trim())).map(b => `<li><b>${esc(b.want) || '–'}</b>${b.block.trim() ? ' – akadály: ' + esc(b.block) : ''}${b.result.trim() ? ' <em>(ha megoldódna: ' + esc(b.result) + ')</em>' : ''}</li>`))) + `</div>`; };
/* a nyomtatható lap összeállítása a rejtett #print dobozba; a nyomtatás és a letöltés is ezt használja */
function prFill(d) {
    const box = $('#print'), day = '2026. december 17.';
    const who = (i, k) => P.filter((_, p) => S.claims[p][k] === i).map(esc).join(', ') || '–', sh = S.sheet;
    const ol = (a, f) => { const r = a.filter(x => x.text.trim()); return r.length ? '<ol>' + r.map(x => `<li>${esc(x.text)}${f ? f(x) : ''}</li>`).join('') + '</ol>' : '<p class="mut">Nincs rögzítve.</p>'; };
    if (d.v === 'sheet') box.innerHTML = `<div class="pr-sheet"><header><small>Innovációs Osztály · évzáró és tervezőnap · ${day}</small><h1>Kérés-lap az IT igazgatónak</h1><p>Mit kérünk, mit vállalunk cserébe, és miről kell közösen dönteni ahhoz, hogy 2027-ben az ötletből működő megoldás legyen.</p></header>
        <section data-l="1"><h2>Amit kérünk</h2>${ol(sh.req)}</section>
        <section data-l="3"><h2>Amit vállalunk</h2>${ol(sh.com)}</section>
        <section data-l="5"><h2>Nyitott döntések</h2>${ol(sh.dec, x => x.who ? ` <em>(kin múlik: ${esc(x.who)})</em>` : '')}</section>
        <footer><div><b>Az első 90 nap</b><p>${esc(sh.first90) || '–'}</p></div><div><b>Gazdák</b><p>${esc(sh.owners) || '–'}</p></div></footer></div>`;
    else if (d.v === 'cards') box.innerHTML = `<div class="pr-cards"><header><small>Innovációs Osztály · ${day}</small><h1>Fókuszkártyák 2027</h1></header>${POINTS.map((pt, i) => `<article data-l="${i < 5 ? i + 1 : ''}"><h2>${esc(pt.n)}</h2><p class="pr-who"><b>Gazda:</b> ${who(i, 'lead')} · <b>Társ:</b> ${who(i, 'pair')} · <b>Szurkoló:</b> ${who(i, 'fan')}</p><dl>${FCF.map(f => `<dt>${esc(f[1])}</dt><dd>${esc(S.fcards[i][f[0]]) || '–'}</dd>`).join('')}</dl></article>`).join('')}</div>`;
    else if (d.v === 'mine') box.innerHTML = personHtml(S.me, true);
    else if (d.v === 'archive') box.innerHTML = `<div class="pr-arch"><header><small>Innovációs Osztály · évzáró és tervezőnap · ${day}</small><h1>Időkapszula 2026: minden válasz</h1><p>Amit a csapat a nap előtt és a napon beírt. A köszönetek és a magunknak írt levelek nincsenek benne: azokat csak a címzettjük, illetve a szerzőjük látja.</p></header>` +
        (P.some((_, p) => S.words[p] && (S.words[p].a || S.words[p].b)) ? `<section><h2>Egy szó</h2><ul>${P.map((n, p) => S.words[p] && (S.words[p].a || S.words[p].b) ? `<li><b>${esc(n)}:</b> 2026 – ${esc(S.words[p].a) || '–'} · 2027 – ${esc(S.words[p].b) || '–'}</li>` : '').join('')}</ul></section>` : '') +
        (P.some((_, p) => (S.xwish[p] || '').trim()) ? `<section><h2>Kívánságok a fán 2027-re</h2><ul>${P.map((n, p) => (S.xwish[p] || '').trim() ? `<li><b>${esc(n)}:</b> ${esc(S.xwish[p])}</li>` : '').join('')}</ul></section>` : '') +
        (P.some((_, p) => (S.xlead[p] || '').trim()) ? `<section><h2>A vendégeink üzenete</h2>${P.map((n, p) => (S.xlead[p] || '').trim() ? `<blockquote>„${esc(S.xlead[p])}”<cite>${esc(n)}</cite></blockquote>` : '').join('')}</section>` : '') +
        P.map((_, p) => FILLS(p) ? personHtml(p, false) : '').join('') + `</div>`;
    else box.innerHTML = `<div class="pr-all"><small>Innovációs Osztály · évzáró és tervezőnap · ${day}</small>${($('#app .sum') || {innerHTML:''}).innerHTML}</div>`;
    box.querySelectorAll('button, .noprint').forEach(b => b.remove());
}
/* köszönetkártya képként: éjkék háttér, a címzett karaktere, az üzenetek papírkártyákon két oszlopban */
async function kudosPng(me, ks) {
  const W = 1400, PAD = 70, GAP = 44, CW = (W - 2 * PAD - GAP) / 2, IP = 34, LH = 44, mini = MINI(me);
  try { await Promise.all([document.fonts.load('84px Shrikhand'), document.fonts.load('600 30px Shantell'), document.fonts.load('700 26px Shantell')]); } catch (e) {}
  const m = document.createElement('canvas').getContext('2d'), TF = '500 30px Shantell, "Segoe UI", Arial, sans-serif', NF = '700 27px Shantell, "Segoe UI", Arial, sans-serif';
  const wrap = (text, width) => { m.font = TF; const out = []; String(text).split(/\n/).forEach(par => { let line = ''; par.split(/\s+/).filter(Boolean).forEach(w => { while (m.measureText(w).width > width) { let c = w.length - 1; while (c > 1 && m.measureText(w.slice(0, c)).width > width) c--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, c)); w = w.slice(c); }
      const t = line ? line + ' ' + w : w; if (m.measureText(t).width > width && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out.length ? out : ['']; };
  const cards = ks.map(k => { const lines = wrap('„' + k.text.trim() + '”', CW - 2 * IP); return {lines, from:P[k.from], h:IP + lines.length * LH + 22 + 34 + IP}; });
  const col = [0, 0], HEAD = 330; cards.forEach(c => { const i = col[0] <= col[1] ? 0 : 1; c.x = PAD + i * (CW + GAP); c.y = HEAD + col[i]; col[i] += c.h + GAP; });
  const H = Math.min(15000, HEAD + Math.max(col[0], col[1]) + 110), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0B1240'); bg.addColorStop(1, '#17226A'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = '#fff'; for (let i = 0; i < Math.round(H / 9); i++) { g.globalAlpha = .25 + rnd() * .6; g.beginPath(); g.arc(rnd() * W, rnd() * H, .8 + rnd() * 1.8, 0, 7); g.fill(); } g.globalAlpha = 1;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  /* fejléc: a címzett karaktere és a cím */
  const f = AVA[pid(me)], okf = typeof f === 'string' && /^[A-Za-z0-9_.-]{1,60}\.(webp|png|jpg|jpeg)$/.test(f); let tx = PAD;
  if (okf) { const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'people/' + f; }); if (img) { const r = 105, cx = PAD + r, cy = 165; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.drawImage(img, cx - r, cy - r, 2 * r, 2 * r); g.restore(); g.lineWidth = 7; g.strokeStyle = '#F2D38A'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); tx = PAD + 2 * r + 40; } }
  g.textBaseline = 'alphabetic'; g.fillStyle = '#F2D38A'; g.font = '600 30px Shantell, "Segoe UI", Arial, sans-serif'; g.fillText('Időkapszula 2026 · InnoXmas', tx, 96);
  let ts = 84; const title = mini ? 'Isten hozott, ' + P[me] + '!' : 'Köszönjük, ' + P[me] + '!'; g.font = ts + 'px Shrikhand, Georgia, serif'; while (g.measureText(title).width > W - PAD - tx && ts > 44) { ts -= 4; g.font = ts + 'px Shrikhand, Georgia, serif'; }
  g.fillStyle = '#FFFDF6'; g.fillText(title, tx, 190); g.fillStyle = '#C9D2F5'; g.font = '500 30px Shantell, "Segoe UI", Arial, sans-serif'; g.fillText(mini ? 'Így üdvözölt a csapat' : 'Ezt írta neked a csapat', tx, 244);
  cards.forEach((c, n) => { g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 26; g.shadowOffsetY = 12; g.fillStyle = n % 2 ? '#FFF8E7' : '#FFFDF8'; rr(c.x, c.y, CW, c.h, 24); g.fill(); g.restore();
    g.strokeStyle = '#E0243A'; g.lineWidth = 2.5; g.setLineDash([9, 8]); rr(c.x + 10, c.y + 10, CW - 20, c.h - 20, 16); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#1D1B33'; g.font = TF; c.lines.forEach((l, i) => g.fillText(l, c.x + IP, c.y + IP + 30 + i * LH)); g.fillStyle = '#B81A2E'; g.font = NF; g.fillText('– ' + c.from, c.x + IP, c.y + IP + c.lines.length * LH + 22 + 26); });
  g.fillStyle = '#9FA9D8'; g.font = '500 24px Shantell, "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('Innovációs Osztály · évzáró és tervezőnap · 2026. december 17.', W / 2, H - 44);
  return await new Promise(res => cv.toBlob(res, 'image/png'));
}
/* letöltés: a böngésző menti a fájlt, a szerverre semmi nem megy */
const dl = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
const EXCSS = 'body{font:16px/1.55 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#17223b;background:#f4f1ea;margin:0;padding:24px}main{max-width:860px;margin:0 auto;background:#fff;border-radius:14px;padding:32px 36px;box-shadow:0 8px 30px -18px rgba(0,0,0,.4)}' +
  'h1{font-size:30px;line-height:1.15;margin:4px 0 10px}h2{font-size:19px;margin:0 0 8px}h3{font-size:16px;margin:14px 0 6px}small{color:#5b6477;letter-spacing:.04em;text-transform:uppercase;font-size:12px;font-weight:700}p{margin:0 0 8px}em{color:#5b6477}' +
  'header{display:flex;align-items:center;gap:16px;margin-bottom:18px;flex-wrap:wrap}section,article{border-left:4px solid #d9d3c4;padding:2px 0 2px 14px;margin:0 0 18px}section[data-l="1"],article[data-l="1"]{border-color:#1f9a5e}section[data-l="2"],article[data-l="2"]{border-color:#2f6fd6}section[data-l="3"],article[data-l="3"]{border-color:#f2b23d}section[data-l="4"],article[data-l="4"]{border-color:#e0243a}section[data-l="5"],article[data-l="5"]{border-color:#8a5cf6}' +
  'ul,ol{margin:0;padding-left:1.25em}li{margin:0 0 4px}blockquote{margin:0 0 12px;padding:10px 14px;background:#faf7ef;border-radius:10px;font-size:17px;white-space:pre-wrap}cite{display:block;font-style:normal;font-weight:700;color:#5b6477;font-size:14px;margin-top:4px}' +
  '.av{width:72px;height:72px;border-radius:50%;overflow:hidden;display:inline-block;flex:none;background:#e8e2d2}.av img,.av svg{width:100%;height:100%;object-fit:cover;display:block}.pr-mine+.pr-mine,.pr-arch>.pr-mine{border-top:2px solid #e8e2d2;padding-top:22px;margin-top:26px}' +
  '.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:0 0 14px}.it,.col,.frame{border:1px solid #e3dccb;border-radius:10px;padding:10px 12px;margin:0 0 8px}.chip{display:inline-block;border:1px solid #d9d3c4;border-radius:999px;padding:1px 10px;margin:0 4px 4px 0;font-size:14px}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}dl{margin:0}dt{font-weight:700;margin-top:6px}dd{margin:0 0 4px}footer{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px}.mut{color:#5b6477}' +
  '@media print{body{background:#fff;padding:0}main{box-shadow:none;padding:0}blockquote,li,.it{break-inside:avoid}}';
const A = {
  phase: d => { const t = {lezarva:['Lezárod a kitöltést? Ezután senki nem írhat a válaszaiba, amíg egyenként újra nem nyitod.', 'Lezárom'], nap:['Elindítod a napot? Megnyílnak a napi nézetek, a pecsétek zárva maradnak.', 'Elindítom'], kitoltes:['Újranyitod a kitöltést mindenkinek?', 'Újranyitom'], utana:['Lezárod a napot? Minden csak olvasható lesz, a köszöneteket ezután csak a címzett látja. Nem vonható vissza.', 'Lezárom a napot']}[d.v]; ask(t[0], t[1], () => { S.phase = d.v; if (d.v === 'utana') FX.burst(160); }); },
  dphase: d => { BE.force({phase:d.v}); refresh(true); },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({keszult:new Date().toISOString(), osszefoglalo:summaryText(), adatok:Object.values(toDocs(S)).filter(d => d.kind !== 'letter')}, null, 2)], {type:'application/json'})); a.download = 'idokapszula-2026.json'; a.click(); toast('A fájl a letöltések között van'); },
  stage: () => { S.ui.stage = !S.ui.stage; },
  xmas: () => { FX.set(!FX.on); if (FX.on) FX.burst(60); },
  szc: d => { const n = +d.v; if (!(n >= 0 && n < SZCPOS.length) || szGone[n]) return; szGone[n] = 1; xMsg = {i:'🍬', t:FORT[szN++ % FORT.length]}; SND.paper(); },
  treereset: () => { trT.forEach(clearTimeout); trT = []; szGone = {}; xMsg = null; TR = TR0(); SND.chime(); },
  star: () => { const now = Date.now(); TR.starT = TR.starT.filter(t => now - t < 4000); TR.starT.push(now); SND.tick(); FX.burst(30);
    if (TR.starT.length >= 7) { TR.starT = []; const n = []; while (n.length < 5) { const v = 1 + Math.floor(Math.random() * 90); if (!n.includes(v)) n.push(v); } n.sort((a, b) => a - b); xMsg = {i:'🎱', t:`Hetes találat! A mai szerencseszámaid: ${n.join(', ')}. A főnyeremény ma is a bejgli.`}; FX.burst(140); SND.fanfare(); }
    else if (TR.starT.length === 3) xMsg = {i:'⭐', t:'Még négyet…'}; },
  nose: () => { TR.nose++; SND.honk(TR.nose); if (TR.nose % 10 === 0) xMsg = {i:'🦌', t:'A rénszarvas szerint ennyi dudálás után ő is kér szaloncukrot.'}; },
  bejgli: () => { if (TR.bej <= 0) return; TR.bej--; SND.paper(); if (TR.bej > 0) return;
    const all = PEOPLE.map((q, i) => i).filter(i => i !== S.me && CHARS[PEOPLE[i].id]), done = all.filter(isDone), pool = done.length ? done : all; if (!pool.length) { TR.bej = 6; return; }
    const c = pool[Math.floor(Math.random() * pool.length)]; TR.blush = PEOPLE[c].id; xMsg = {i:'🕵️', t:`Ki ette meg az utolsó szelet bejglit? A morzsák nyomai egyértelműen ${PEOPLE[c].name} felé vezetnek.`};
    later(() => { TR.blush = null; TR.bej = 6; xr(); }, 6000); },
  candle: () => { TR.tip = Date.now(); SND.whoosh(); const mine = !FILLS(S.me) || isDone(S.me);
    if (mine || TR.lit) { TR.party = !TR.party; xMsg = {i:'🪩', t:TR.party ? 'Diszkó üzemmód a fán!' : 'Vissza a méltóságteljes ragyogáshoz.'}; }
    else { TR.lit = true; xMsg = {i:'🕯️', t:'A láng átugrott a fára: égnek a gyertyák!'}; later(() => SND.ignite(), 400); } },
  elf: () => { const a = elves(), d = today(); if (!a.includes(d)) a.push(d); try { localStorage.setItem('ik-elves', JSON.stringify(a)); } catch (e) {} SND.chime(); FX.burst(50); xMsg = {i:'🧝', t:`Megtaláltad a bújós manót! Holnap máshol rejtőzik. Eddig ${a.length} napon találtad meg.`}; },
  who: () => { TR.who = 1 - TR.who; if (TR.who) SND.jingle(); else SND.bell(); const now = Date.now(); TR.whoT = TR.whoT.filter(t => now - t < 5000); TR.whoT.push(now);
    if (TR.whoT.length >= 8 && !TR.dlg) { TR.whoT = []; TR.dlg = 1;
      [['Jézuska', 'Karácsonykor én jövök, ez így van rendjén.'], ['Télapó', 'December 6-án már itt jártam, csak benéztem a bejgliért.'], ['Jézuska', 'Akkor te csengess, én hozom a fát.'], ['Télapó', 'Megegyeztünk. A szaloncukron viszont megosztozunk.']]
        .forEach(([b, t], n) => later(() => { xMsg = {i:n % 2 ? '🎅' : '👼', b, t}; if (n % 2) SND.jingle(); else SND.bell(); if (n === 3) TR.dlg = 0; xr(); }, n * 2400)); } },
  sound: () => { SND.set(!SND.on); if (SND.on) SND.chime(); },
  scrollto: d => { const id = d.v; setTimeout(() => { const e = IDOK(id) && document.getElementById(id); if (e) e.scrollIntoView({block:'start', behavior:RM ? 'auto' : 'smooth'}); }, 60); },
  tcard: d => { const k = d.v, hov = window.matchMedia && matchMedia('(hover: hover)').matches; if (!IDOK(k)) return; if (!hov && TFLIP !== k) { TFLIP = k; return; } TFLIP = null;
    setTimeout(() => { const e = document.getElementById('ablak-' + k); if (!e) return; e.scrollIntoView({block:'center', behavior:RM ? 'auto' : 'smooth'}); e.classList.add('ping'); setTimeout(() => e.classList.remove('ping'), 2600); }, 60); },
  vsay: d => { const l = VSAY[d.v]; if (!l) return; ({balazs:SND.bell, boti:SND.whoosh, matyi:SND.jingle, judit:SND.chime, stefanie:SND.clink, krisz:SND.clink}[d.v] || SND.pop)(); vbN[d.v] = (vbN[d.v] || 0) + 1; VB = {k:d.v, t:l[(vbN[d.v] - 1) % l.length]}; clearTimeout(vbT); vbT = setTimeout(() => { VB = null; document.querySelectorAll('.vbubble').forEach(x => x.remove()); }, 3600); },
  leave: () => ask('Kilépsz ezen az eszközön? A válaszaid megmaradnak; visszalépni a személyes linkeddel tudsz.', 'Kilépek', () => { Promise.resolve(BE.leave && BE.leave()).catch(() => {}).then(() => { location.hash = ''; location.reload(); }); }),
  reset: () => ask('Minden beírt adat elvész, és visszaállnak a mintaadatok. Biztos?', 'Visszaállítom', () => { BE.reset(); location.hash = '#kezdolap'; refresh(true); toast('Mintaadatok visszaállítva'); }),
  step: d => { S.step = Math.max(1, Math.min(7, +d.v)); }, block: d => { S.block = Math.max(0, Math.min(AGENDA.length-1, +d.v)); },
  reopen: d => { S.reopen[+d.v] = !S.reopen[+d.v]; },
  'add-entry': () => { S.entries.push({id:uid('e' + S.me), who:S.me, text:'', focus:0, q:3, with:[], fav:false, why:'', mk:[[],[],[]]}); },
  'add-block': () => { S.blockers.push({id:uid('b'), who:S.me, want:'', block:'', result:''}); S.noBlock[S.me] = false; },
  noblock: () => { S.noBlock[S.me] = !S.noBlock[S.me]; },
  del: d => { const o = byId(d.k, d.id), t = (o.text || o.want || '').trim(), go = () => { S[d.k] = S[d.k].filter(x => x.id !== d.id); }; if (t) ask(`Törlöd ezt: „${t}”?`, 'Törlöm', go); else go(); },
  with: d => { const e = byId('entries', d.id), p = +d.p; e.with = e.with.includes(p) ? e.with.filter(x => x !== p) : e.with.concat(p); },
  fav: d => { const e = byId('entries', d.id); e.fav = !e.fav; },
  seal: d => { const n = +d.v; ask(`Feltöröd ${['az','a','a','a','az','a','a'][n-1]} ${n}. pecsétet („${SEALS[n-1].name}”)? Mindenkinél azonnal megnyílik, és nem zárható vissza.`, 'Feltöröm', () => ceremony(n)); },
  draw: d => { const k = d.v, x = DRAWS.find(y => y.k === k), go = () => { S.draw = Object.assign({}, S.draw, {[k]:makeDraw(k)}); }; if (!isHost() || !x) return; if (S.draw[k]) ask('Újrasorsolod? („' + x.n + '”) A mostani beosztás elvész, és mindenkinél az új jelenik meg.', 'Újrasorsolom', go); else go(); },
  timer: d => { const a = AGENDA[+d.v]; S.timer = {end:Date.now() + a.min*60000, label:a.n + ' · ' + a.min + ' perc'}; },
  'timer-add': () => { if (S.timer) S.timer.end += 300000; }, 'timer-stop': () => { S.timer = null; },
  'park-del': d => { S.parking.splice(+d.v, 1); }, 'todo-del': d => { S.todo.splice(+d.v, 1); },
  fp: d => { S.ui.fp = +d.v; }, ff: d => { S.ui.ff = +d.v; },
  mk: d => { const m = byId('entries', d.id).mk[+d.v], i = m.indexOf(S.me); if (i > -1) m.splice(i, 1); else m.push(S.me); },
  tip: d => { if (S.phase === 'nap') S.guess.tips[d.id + '_' + S.me] = +d.v; }, reveal: d => { S.guess.shown[d.id] = true; },
  'guess-go': d => { S.guess.i = Math.max(0, +d.v); },
  vote: d => { byId('succ', d.id).votes.push(S.me); },
  unvote: d => { const v = byId('succ', d.id).votes, i = v.indexOf(S.me); if (i > -1) v.splice(i, 1); },
  sel: d => { const s = S.ui.sel; S.ui.sel = s.includes(d.id) ? s.filter(x => x !== d.id) : s.concat(d.id).slice(-2); },
  merge: () => { const [a, b] = S.ui.sel.map(id => byId('succ', id)); ask(`Összevonod? „${b.text}” beolvad ebbe: „${a.text}”.`, 'Összevonom', () => { b.into = a.id; S.succ.forEach(x => { if (x.into === b.id) x.into = a.id; }); S.ui.sel = []; toast('Összevonva'); }); },
  'vote-open': () => { S.vote = 'vote'; S.ui.sel = []; },
  'vote-close': () => ask('Lezárod a szavazást? Az eredmény mindenkinél megjelenik.', 'Lezárom', () => { S.vote = 'closed'; FX.burst(160); }),
  env: d => { const i = +d.v; if (isHost() || S.phase === 'utana') S.envSel = i; else toast('A borítékokat a házigazda nyitja.'); },
  'env-next': () => { if (S.env[S.envSel] < korder(S.envSel).length) S.env[S.envSel]++; },
  'env-copy': () => { copy(P[S.me] + ' – köszönetek 2026\n\n' + kudosFor(S.me).map(k => '„' + k.text + '” – ' + P[k.from]).join('\n'), 'A lapod a vágólapon van'); },
  hi: d => { const v = byId('visions', d.id); v.hi = !v.hi; },
  kl: d => { S.ui.kl = d.v; },
  star: d => { const l = S.tables[d.t], c = l.find(x => x.id === d.id); if (!c.star && l.filter(x => x.star).length >= 3) return toast('Asztalonként legfeljebb három kártya jelölhető.'); c.star = !c.star; if (!c.star) c.votes = []; },
  'card-del': d => { S.tables[d.t] = S.tables[d.t].filter(x => x.id !== d.id); },
  cvote: d => { const v = S.tables[d.t].find(x => x.id === d.id).votes, i = v.indexOf(S.me); if (i > -1) v.splice(i, 1); else v.push(S.me); },
  fate: d => { const o = byId('objs', d.id), was = o.fate; o.fate = was === d.v ? null : d.v;
    if (o.fate === 'com' || o.fate === 'dec') { const l = S.sheet[o.fate], max = o.fate === 'dec' ? 3 : 5; if (l.some(x => x.text === o.text)) return; if (l.length >= max) { o.fate = was; return toast('Ez a rész betelt: legfeljebb ' + max + ' fér rá.'); } l.push({text:o.text, who:''}); toast('Felkerült a Kérés-lapra'); } },
  'to-sheet': d => { const l = S.sheet[d.k]; if (l.some(x => x.text === d.text)) return toast('Ez már rajta van a lapon.'); if (l.length >= 5) return toast('A lapra legfeljebb öt kérés fér.'); l.push({text:d.text}); },
  'sheet-add': d => { S.sheet[d.k].push({text:'', who:''}); },
  'sheet-del': d => { S.sheet[d.k].splice(+d.v, 1); },
  'sheet-copy': () => { const s = S.sheet, li = a => a.map((x, i) => (i+1) + '. ' + x.text + (x.who ? ' (kin múlik: ' + x.who + ')' : '')).join('\n') || '–';
    copy('KÉRÉS-LAP AZ IT IGAZGATÓNAK\n\nKérések:\n' + li(s.req) + '\n\nVállalások:\n' + li(s.com) + '\n\nNyitott döntések:\n' + li(s.dec) + '\n\nAz első 90 nap: ' + (s.first90 || '–') + '\nGazdák: ' + (s.owners || '–'), 'A Kérés-lap a vágólapon van'); },
  claim: d => { const c = S.claims[S.me], i = +d.v; c[d.k] = c[d.k] === i ? null : i; },
  'wish-show': () => ask('Felolvassátok a kívánságokat? Innentől mindenki látja mindet, név szerint, és már nem lehet módosítani őket.', 'Megnyitom', () => { S.wishShown = true; FX.burst(90); }),
  'lead-show': () => ask('Megnyitod a vendégek borítékját? Az üzenetüket innentől mindenki látja.', 'Megnyitom', () => { S.leadShown = true; FX.burst(90); }),
  'market-show': () => ask('Felfeded a zsetonokat? Mindenki látni fogja, ki hova tette a sajátját.', 'Felfedem', () => { S.marketShown = true; }),
  'fc-copy': () => { copy(POINTS.map((pt, i) => { const w = k => P.filter((_, p) => S.claims[p][k] === i).join(', ') || '–'; return pt.n + '\nGazda: ' + w('lead') + ' · Társ: ' + w('pair') + '\n' + FCF.map(f => f[1] + ': ' + (S.fcards[i][f[0]] || '–')).join('\n'); }).join('\n\n'), 'A fókuszkártyák a vágólapon vannak'); },
  'letter-seal': () => { const l = S.letters[S.me]; if (!l.text.trim()) return toast('Előbb írj néhány sort.'); ask('Lepecsételed a leveledet? Utána 2027. december 1-jéig te sem látod.', 'Lepecsételem', () => { l.sealed = true; toast('Lepecsételve 2027 decemberéig'); FX.burst(80); }); },
  /* nyomtatás: a kiválasztott lapot a rejtett #print elembe építjük, a nyomtatási stílus csak azt mutatja; nyomtatás idejére világos téma */
  print: d => {
    const box = $('#print'), root = document.documentElement, was = root.getAttribute('data-theme');
    prFill(d);
    const done = () => { window.removeEventListener('afterprint', done); if (was) root.setAttribute('data-theme', was); else root.removeAttribute('data-theme'); };
    root.setAttribute('data-theme', 'light'); window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
  },
  /* letöltés önálló HTML-fájlként: ugyanaz a lap, mint a nyomtatásnál; böngészőben megnyitható, onnan PDF-be menthető */
  export: d => { const v = ['mine', 'all', 'archive'].includes(d.v) ? d.v : 'mine', box = $('#print'); if (v === 'archive' && !(isHost() && S.phase === 'utana')) return; prFill({v});
    box.querySelectorAll('img').forEach(i => { try { i.setAttribute('src', new URL(i.getAttribute('src'), location.href).href); } catch (e) {} });
    const title = v === 'mine' ? P[S.me] + ' lapja – Időkapszula 2026' : v === 'archive' ? 'Időkapszula 2026 – minden válasz' : 'Időkapszula 2026 – összefoglaló';
    const html = `<!DOCTYPE html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${EXCSS}</style></head><body><main>${box.innerHTML}</main></body></html>`;
    box.innerHTML = ''; dl(new Blob([html], {type:'text/html;charset=utf-8'}), 'idokapszula-2026-' + (v === 'mine' ? pid(S.me) : v === 'archive' ? 'minden-valasz' : 'osszefoglalo') + '.html'); toast('Letöltve. A fájl a böngésződ letöltései között van.'); },
  /* a neked írt köszönetek egyetlen képen, emlékbe: a böngésző rajzolja meg, a szerverre semmi nem megy */
  'kudos-png': () => { const me = S.me, ks = kudosFor(me); if (!ks.length) return toast('Még nincs neked írt üzenet, amit letölthetnél.'); kudosPng(me, ks).then(b => { if (b) { dl(b, 'koszonetek-' + pid(me) + '.png'); toast('Letöltve. A kép a böngésződ letöltései között van.'); } else toast('A képet most nem sikerült elkészíteni. Próbáld a „Saját lap letöltése” gombot.'); }, () => toast('A képet most nem sikerült elkészíteni. Próbáld a „Saját lap letöltése” gombot.')); },
  'sum-copy': () => { copy(summaryText(), 'Az összefoglaló a vágólapon van'); }
};
document.addEventListener('click', ev => {
  const m = ev.target.closest('[data-modal]'); if (m) return closeAsk(m.dataset.modal === 'yes');
  const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = A[b.dataset.act]; if (!f) return;
  lastSig = sigOf(b); f(b.dataset); render(); if (!askFn) refocus(lastSig);
});
document.addEventListener('keydown', ev => {
  if (askFn) {
    if (ev.key === 'Escape') return closeAsk(false);
    if (ev.key === 'Tab') { const bs = $('#modal').querySelectorAll('button'), i = [].indexOf.call(bs, document.activeElement); ev.preventDefault(); bs[(i + (ev.shiftKey ? bs.length - 1 : 1)) % bs.length].focus(); }
    return;
  }
  /* kivetítéshez: a jobbra nyíl és a PageDown (prezentációs távirányító) lépteti az aktuális nézetet */
  if ((ev.key === 'ArrowRight' || ev.key === 'PageDown') && !/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) { const nx = document.querySelector('[data-next]:not(:disabled)'); if (nx) { ev.preventDefault(); nx.click(); } }
});
document.addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.target, inp = $('input[type=text]', f), t = inp.value.trim(), k = f.dataset.form; if (!t) return;
  if (k === 'join') return boot(t.replace(/^.*#join=/, ''));
  if (k === 'park') S.parking.push(t); else if (k === 'todo') S.todo.push(t);
  else if (k === 'card') S.tables[f.dataset.t].push({id:uid(f.dataset.t), text:t, by:S.me, star:false, ts:Date.now(), votes:[]});
  else if (k === 'obj') S.objs.push({id:uid('o'), text:t, role:+$('#objrole').value, fate:null, ts:Date.now()});
  render();
});
/* szövegmezők: az állapot frissül, a nézet nem rajzolódik újra, így a fókusz megmarad */
document.addEventListener('input', ev => {
  const e = ev.target, d = e.dataset;
  if (e.id === 'me') { BE.setIdentity(pid(+e.value)); return boot(); }
  if (d.k) { const o = byId(d.k, d.id); if (!o) return; o[d.f] = d.num ? +e.value : e.value;
    if (e.tagName === 'SELECT' && d.re) return render();
    if (d.k === 'entries' && d.f === 'text') { const sg = SUGG.find(x => x[0] === e.value.trim()); if (sg) { o.focus = sg[1]; const fs = e.closest('.qline') && e.closest('.qline').querySelector('select[data-f="focus"]'); if (fs) fs.value = String(sg[1]); } }
    const c = $('[data-cnt="' + d.id + '"]'); if (c) c.textContent = e.value.length + ' / 300';
    if (view().id === 'kitoltes') { const dn = stepDone(S.me); [].forEach.call(document.querySelectorAll('#steps button'), (b, i) => b.classList.toggle('ok', dn[i])); const n = dn.filter(Boolean).length, pr = $('#prog'); pr.textContent = n + ' / ' + NST(S.me) + ' kész'; pr.className = 'chip ' + (n === NST(S.me) ? 'good' : 'warn'); doneHint(n === NST(S.me)); } }
  else if (d.sh) S.sheet[d.sh][+d.i][d.f] = e.value;
  else if (d.fc) S.fcards[+d.fc][d.f] = e.value;
  else if (e.id === 'word-a') S.words[S.me].a = e.value.trim();
  else if (e.id === 'word-b') S.words[S.me].b = e.value.trim();
  else if (e.id === 'three') S.three = e.value;
  else if (e.id === 'first90') S.sheet.first90 = e.value;
  else if (e.id === 'owners') S.sheet.owners = e.value;
  else if (e.id === 'letter') S.letters[S.me].text = e.value;
  else if (e.id === 'xwish') { S.xwish[S.me] = e.value.slice(0, 200); const c = $('#xwishc'); if (c) c.textContent = S.xwish[S.me].length + ' / 200'; }
  else if (e.id === 'xlead') { S.xlead[S.me] = e.value.slice(0, 800); const c = $('#xleadc'); if (c) c.textContent = S.xlead[S.me].length + ' / 800'; }
  else if (e.id === 'mini-grow' || e.id === 'mini-expect') { S.mini[S.me][e.id.slice(5)] = e.value; const dn = stepDone(S.me), n = dn.filter(Boolean).length, pr = $('#prog'); [].forEach.call(document.querySelectorAll('#steps button'), (b, i) => b.classList.toggle('ok', dn[i])); if (pr) { pr.textContent = n + ' / 2 kész'; pr.className = 'chip ' + (n === 2 ? 'good' : 'warn'); } }
  else return;
  save(700);
  const sv = $('#saved'); if (sv) sv.textContent = 'Mentés…';
});
document.addEventListener('change', ev => { if (/^word-/.test(ev.target.id)) render(); });
document.addEventListener('toggle', ev => { if (ev.target.id === 'fhelp') fhOpen = ev.target.open; }, true);
window.addEventListener('hashchange', () => { if (/^#join=/.test(location.hash)) return boot(); render(); window.scrollTo(0, 0); });
{ let v = '1'; try { v = localStorage.getItem('ik-xmas') || '1'; } catch (e) {} FX.set(v === '1'); }   /* az ünnepi mód alapból be van kapcsolva, a választás megmarad */
boot();
