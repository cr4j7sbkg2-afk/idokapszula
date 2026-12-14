"""Végigkattintás demó módban, két böngészőfülön (házigazda + résztvevő).
Futtatás a repó gyökeréből:  python3 tests/e2e.py
Kell hozzá: pip install playwright  (és egy Chrome/Chromium; a CHROME környezeti változóval megadható az útja)."""
import os, sys, threading, http.server, functools, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
h = functools.partial(Q, directory=ROOT)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
errs, fails = [], []
def ok(label, cond):
    print(('ok   ' if cond else 'HIBA ') + label)
    if not cond: fails.append(label)
with sync_playwright() as pw:
    kw = {'args': ['--no-sandbox']}
    if os.environ.get('CHROME') or os.path.exists('/usr/bin/google-chrome'): kw['executable_path'] = os.environ.get('CHROME', '/usr/bin/google-chrome')
    br = pw.chromium.launch(**kw)
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    def page(who):
        p = ctx.new_page(); p.on('pageerror', lambda e: errs.append(who + ': ' + str(e))); p.on('console', lambda m: errs.append(who + ': ' + m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
        p.goto(URL); p.wait_for_selector('#me'); p.select_option('#me', label=who); p.wait_for_timeout(300); return p
    def go(p, v): p.evaluate("v => location.hash = '#' + v", v); p.wait_for_timeout(250)
    def yes(p): p.click('[data-modal=yes]'); p.wait_for_timeout(500)
    def txt(p): return p.inner_text('#app')
    host = page('Stefanie'); host.click('[data-act=reset]'); yes(host)
    cs = page('Csani')

    # --- kitöltés fázis ---
    go(cs, 'kitoltes'); cs.fill('.qline input[type=text] >> nth=0', 'Tesztelt tétel 123'); cs.wait_for_timeout(1200)
    ok('a mentés jelzése megjelenik', 'Mentve' in cs.inner_text('#saved'))
    cs.reload(); cs.wait_for_selector('#me'); go(cs, 'kitoltes')
    ok('újratöltés után megmarad a beírt szöveg', cs.input_value('.qline input[type=text] >> nth=0') == 'Tesztelt tétel 123')
    ok('1. lépés: a Tétel mezőhöz ajánláslista tartozik', cs.locator('#sugg option').count() > 20 and cs.get_attribute('.qline input[type=text] >> nth=0', 'list') == 'sugg')
    cs.fill('.qline input[type=text] >> nth=1', 'Diskurzusradar'); cs.wait_for_timeout(200)
    ok('ajánlás választásakor a fókusz is beáll', cs.input_value('.qline >> nth=1 >> select[data-f=focus]') == '2')
    cs.select_option('.qline >> nth=0 >> select[data-f=q]', label='Egész év'); cs.wait_for_timeout(1200)
    ok('a Mikor mezőben választható az Egész év', cs.input_value('.qline >> nth=0 >> select[data-f=q]') == '4')
    cs.fill('.redo input >> nth=0', 'Tesztelt tanulság 456'); cs.wait_for_timeout(1200); cs.reload(); cs.wait_for_selector('#me'); go(cs, 'kitoltes')
    ok('1. lépés: a nem kötelező „másképp csinálnám” sor mentődik', cs.locator('.redo input').count() == 3 and cs.input_value('.redo input >> nth=0') == 'Tesztelt tanulság 456')
    seen = host.evaluate("async () => JSON.stringify((await BE.load()).docs).includes('Tesztelt tanulság')")
    ok('pecsét előtt a házigazda sem kapja meg más „másképp csinálnám” sorát', seen is False)
    ok('kitöltés 1. lépés: fókuszmagyarázat példákkal', cs.locator('#fhelp .fh').count() == 6 and 'Például 2026-ból' in cs.inner_text('#fhelp'))
    cs.click('#fhelp summary'); cs.click('[data-act=add-entry]'); cs.wait_for_timeout(300)
    ok('a becsukott fókuszmagyarázat újrarajzolás után is csukva marad', cs.get_attribute('#fhelp', 'open') is None)
    cs.click('#fhelp summary'); cs.click('#steps button >> nth=4'); cs.wait_for_timeout(300)
    ok('kitöltés 5. lépés: fókuszmagyarázat 2027-es példákkal', 'Például 2027-re' in cs.inner_text('#fhelp')); cs.click('#steps button >> nth=0'); cs.wait_for_timeout(300)
    # 2. lépés: név nélküli tétel nem jelölhető, és a lépés csak megnevezett, megindokolt kedvenccel kész
    cs.click('[data-act=add-entry]'); cs.wait_for_timeout(200)
    nnamed = cs.evaluate("[].filter.call(document.querySelectorAll('.qline input[data-f=text]'), i => i.value.trim()).length")
    nall = cs.locator('.qline input[data-f=text]').count()
    cs.click('#steps button >> nth=1'); cs.wait_for_timeout(300)
    ok('2. lépés: csak a megnevezett tételek jelölhetők', nall > nnamed and cs.locator('.qline.fav').count() == nnamed)
    while cs.locator('.qline.fav button[aria-pressed=true]').count(): cs.click('.qline.fav button[aria-pressed=true] >> nth=0'); cs.wait_for_timeout(150)
    cs.click('.qline.fav button >> nth=0'); cs.wait_for_timeout(300)
    ok('2. lépés: indoklás nélküli jelöléssel még nincs kész', 'ok' not in (cs.get_attribute('#steps button >> nth=1', 'class') or '').split())
    ok('2. lépés: az indoklás mezőnek van címkéje', cs.evaluate("document.querySelector('.qline.fav [data-f=why]').labels.length") == 1)
    cs.fill('.qline.fav [data-f=why] >> nth=0', 'Mert végre élesben is kipróbáltuk'); cs.wait_for_timeout(1200)
    ok('2. lépés: megnevezett, megindokolt kedvenccel kész', 'ok' in (cs.get_attribute('#steps button >> nth=1', 'class') or '').split())
    cs.click('#steps button >> nth=0'); cs.wait_for_timeout(300)
    go(cs, 'ev-fal'); ok('zárt pecsét: az Év-fal zárva', 'még zárva van' in txt(cs))
    seen = cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'fill' && d.owner !== 'csani').length")
    ok('kitöltéskor más válasza az adatrétegből sem jön le', seen == 0)
    go(host, 'hazigazda'); ok('házigazda: csak darabszámok', '7 / 7' in txt(host) and 'Tesztelt' not in txt(host))
    # --- biztonság: más sora nem megbízható, beágyazott kód nem fut ---
    bad = cs.evaluate("""JSON.stringify(cleanDocs([
      {kind:'fill', owner:'balazs', key:'1', data:{entries:[{id:'e1', text:'x', focus:'1" onmouseover="x', q:99, with:'nem tömb'}, {id:'e" onclick="x', text:'y'}], redo:'nem tömb'}},
      {kind:'card', owner:'-', key:'a" onclick="x', data:{t:'A', text:'x'}},
      {kind:'vote', owner:'balazs', key:'main', data:{v:{s_csani:1e9}}},
      {kind:'mark', owner:'balazs', key:'main', data:{m:{e1:'nem tömb'}}},
      {kind:'obj', owner:'-', key:'o1', data:{text:5, role:'x', fate:'<b>'}},
      {kind:'fill', owner:'nem-letezo', key:'1', data:{}}, {kind:'ismeretlen', owner:'-', key:'x', data:{}}, null]))""")
    import json as _j; bd = _j.loads(bad)
    ok('tisztító: hibás típus, azonosító és ismeretlen sor nem jut a felületre', len(bd) == 4 and 'onmouseover' not in bad and 'onclick' not in bad and '1000000000' not in bad
       and bd[0]['data']['entries'] == [{'id': 'e1', 'text': 'x', 'focus': 0, 'q': 3, 'with': []}] and bd[3]['data'] == {'text': '', 'role': 0, 'fate': None, 'ts': 0})
    stt = cs.evaluate("""JSON.stringify(cleanState({phase:'<b>', block:'9" onclick="x', vote:5, seals:'nem tömb', env:{csani:1e9, 'x" y="':1}, envSel:'" onmouseover="x', guess:{i:-5, shown:'x'},
      wishFocus:{w_csani_0:'1" onmouseover="x'}, merged:{s_csani:'a" b="'}, sheet:{req:[{text:5}], dec:'x'}, parking:[5, 'ok'], timer:{end:'x'}, draw:{trio:[['csani', '" onclick="x'], 'x'], pair:5}}))""")
    sd = _j.loads(stt)
    ok('tisztító: a közös állapot hibás mezői sem jutnak a felületre', 'onclick' not in stt and 'onmouseover' not in stt and sd['phase'] == 'kitoltes' and sd['block'] == 0 and len(sd['seals']) == 7
       and sd['env'] == {} and sd['envSel'] is None and sd['wishFocus'] == {} and sd['merged'] == {} and sd['parking'] == ['', 'ok'] and sd['timer'] is None and sd['draw'] == {'trio': [['csani']]})
    vv = cs.evaluate("JSON.stringify(cleanDocs([{kind:'vote', owner:'balazs', key:'main', data:{v:{s_csani:3, s_judit:3, s_petra:2}}}])[0].data.v)")
    ok('tisztító: egy személytől összesen legfeljebb három szavazat számít', sum(_j.loads(vv).values()) == 3)
    n0 = len(errs)
    ran = cs.evaluate("""() => new Promise(r => { const d = document.createElement('div'); d.innerHTML = '<img src="data:image/png;base64,AA" onerror="window.__csp=1">'; document.body.appendChild(d); setTimeout(() => { d.remove(); r(window.__csp || 0); }, 400); })""")
    blocked = [e for e in errs[n0:] if 'Content Security Policy' in e]; del errs[n0:]   # a szándékosan kiváltott tiltás nem hiba
    ok('tartalombiztonsági szabály: beágyazott eseménykezelő nem fut le', ran == 0 and len(blocked) == 1 and cs.locator('meta[http-equiv="Content-Security-Policy"]').count() == 1)
    ok('nincs külső erőforrás az oldalon', cs.evaluate("[...document.querySelectorAll('script[src],link[href]')].every(e => !/^https?:/.test(e.getAttribute('src') || e.getAttribute('href')))"))
    ok('házigazda: az ellenőrző táblában van Eszközök oszlop', 'eszközök' in host.inner_text('table.tbl').lower() and host.locator('table.tbl tbody tr >> nth=0 >> td').count() == 5)
    ok('pecsét előtt nincs személyes összegzés a kezdőlapon', (go(cs, 'kezdolap') or True) and cs.locator('#myyear').count() == 0)
    # --- sorsoló ---
    ok('sorsolás előtt a résztvevő kezdőlapján nincs sorsolási doboz', (go(cs, 'kezdolap') or True) and cs.locator('#draws').count() == 0)
    for k in ['trio', 'pair', 'tab', 'red']: host.click('[data-act=draw][data-v=%s]' % k); host.wait_for_timeout(250)
    d = host.evaluate("S.draw")
    names = sorted(x for g in d['trio'] for x in g)
    ok('triók: három csoport, mindenki pontosan egyszer', len(d['trio']) == 3 and len(names) == 10 and len(set(names)) == 10 and all(3 <= len(g) <= 4 for g in d['trio']))
    ok('párok: öt pár, mindenki pontosan egyszer', len(d['pair']) == 5 and all(len(g) == 2 for g in d['pair']) and len({x for g in d['pair'] for x in g}) == 10)
    ok('vörös csapat: három szereplő, a házigazda nincs köztük', len(d['red']) == 3 and 'stefanie' not in [g[0] for g in d['red']])
    ok('asztalok: a házigazda sosem asztalgazda', host.evaluate("Array.from({length:200}, () => makeDraw('tab')).every(g => g.length === 3 && g.every(x => x[0] !== 'stefanie'))"))
    cs.wait_for_timeout(1500); go(cs, 'ev-fal'); go(cs, 'kezdolap'); cs.wait_for_timeout(400)
    ok('résztvevő: a kezdőlapon látja a sorsolást és a saját helyét', cs.locator('#draws').count() == 1 and cs.inner_text('#draws').count('te itt vagy') >= 3 and cs.locator('#draws [data-act=draw]').count() == 0)
    host.click('[data-act=draw][data-v=red]'); host.wait_for_timeout(200); ok('újrasorsolás előtt megerősítést kér', host.locator('[data-modal=yes]').is_visible()); host.click('[data-modal=no]'); host.wait_for_timeout(200)
    ok('megszakított újrasorsolás nem változtat', host.evaluate("JSON.stringify(S.draw.red)") == __import__('json').dumps(d['red'], separators=(',', ':')))
    ok('a házigazda sem kapja meg mások kitöltését', host.evaluate("async () => (await BE.load()).docs.filter(d => (d.kind === 'fill' || d.kind === 'kudos') && d.owner !== 'stefanie').length") == 0)
    # --- az új kolléga rövid lapja ---
    beni = page('Beni'); ok('Beni: a kezdőlapon kétlépéses kitöltés várja', '/ 2 lépés' in txt(beni) and 'nincs előzetes kitöltésed' not in txt(beni))
    go(beni, 'kitoltes'); ok('Beni: rövid lap öt témával, példákkal', 'Isten hozott, Beni' in txt(beni) and beni.locator('.qline input[data-k=wishes]').count() == 5 and (beni.get_attribute('.qline input[data-k=wishes] >> nth=0', 'placeholder') or '').startswith('pl.'))
    beni.fill('.qline input[data-k=wishes] >> nth=0', 'Beni tesztelt témája 789'); beni.wait_for_timeout(1200); beni.click('#steps button >> nth=1'); beni.wait_for_timeout(300)
    beni.fill('#mini-grow', 'Tesztelt fejlődési cél'); beni.wait_for_timeout(1200); beni.reload(); beni.wait_for_selector('#me'); go(beni, 'kitoltes')
    ok('Beni: a rövid lap mentődik', beni.input_value('.qline input[data-k=wishes] >> nth=0') == 'Beni tesztelt témája 789' and (beni.click('#steps button >> nth=1') or True) and beni.input_value('#mini-grow') == 'Tesztelt fejlődési cél')
    ok('pecsét előtt a házigazda sem kapja meg az új kolléga lapját', host.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'fill' && d.owner === 'beni').length") == 0)
    go(host, 'hazigazda'); ok('házigazda: az új kolléga is szerepel az ellenőrző táblában', 'új kolléga' in host.inner_text('table.tbl') and '/ 2' in host.inner_text('table.tbl') and 'üdvözlés' in host.inner_text('table.tbl'))
    go(cs, 'kitoltes'); cs.click('#steps button >> nth=3'); cs.wait_for_timeout(300)
    ok('4. lépés: az új kollégának üdvözlés írható, de nem kötelező', 'üdvözlés · nem kötelező' in txt(cs) and cs.locator('textarea[data-k=kudos]').count() == 9 and 'ok' in (cs.get_attribute('#steps button >> nth=3', 'class') or '').split())
    cs.click('#steps button >> nth=4'); cs.wait_for_timeout(300); ok('5. lépés: a mezőkben példa áll', (cs.get_attribute('.qline.wish input >> nth=0', 'placeholder') or '').startswith('pl.'))
    cs.click('#steps button >> nth=0'); cs.wait_for_timeout(300)
    # --- karakterek és ünnepi mód ---
    go(cs, 'kezdolap'); ok('karakterek: mindenki mellett megjelenik egy', cs.locator('#app .av').count() >= 10)
    ok('ünnepi mód: alapból be van kapcsolva, és kikapcsolható', cs.get_attribute('#xmasbtn', 'aria-pressed') == 'true' and cs.evaluate("document.documentElement.classList.contains('xmas')") and (cs.click('#xmasbtn') or True) and cs.get_attribute('#xmasbtn', 'aria-pressed') == 'false' and not cs.evaluate("document.documentElement.classList.contains('xmas')"))
    cs.click('#xmasbtn'); cs.wait_for_timeout(200)
    # --- InnoXmas-nyitókép és csapatkép ---
    vis = lambda sel: cs.evaluate("s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }", sel)
    ok('InnoXmas: a nyitóképen tízen vannak a faluban, és nyolc mézeskalács számol vissza', vis('.xhero') and cs.locator('.xhero .villager').count() == 10 and cs.locator('.xhero .gbm').count() == 8 and all(c.isdigit() for c in cs.evaluate("[...document.querySelectorAll('.xhero .gbm b')].map(b => b.textContent).join('')")))
    cs.wait_for_timeout(1500); ok('InnoXmas: a falu képei betöltődnek', cs.evaluate("[...document.querySelectorAll('.xhero img')].every(i => i.complete && i.naturalWidth > 0)"))
    cs.click('.villager[data-v="judit"]'); cs.wait_for_timeout(200); b1 = cs.evaluate("(document.querySelector('.vbubble') || {}).textContent || ''")
    cs.click('.villager[data-v="judit"]'); cs.wait_for_timeout(200); b2 = cs.evaluate("(document.querySelector('.vbubble') || {}).textContent || ''")
    ok('InnoXmas: a szereplő kattintásra megszólal, másodszorra mást mond', len(b1) > 5 and len(b2) > 5 and b1 != b2 and cs.locator('.vbubble').count() == 1)
    ok('InnoXmas: a csapatképen a tíz kolléga és a két vendég szerepel', vis('.xteam') and cs.locator('.xt-grid figure').count() == 12 and 'Szánhajtó kapitány' in txt(cs) and 'Karácsonyi postás' in txt(cs))
    ok('InnoXmas: nincs vízszintes görgetés a teljes szélességű nyitóképpel', cs.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"))
    # --- adventi ház és karácsonyfa ---
    kesz = cs.evaluate("[...document.querySelectorAll('#app .frame .chip')].filter(c => / · kész$/.test(c.textContent.trim())).length")
    ok('adventi ház: annyi ablak van nyitva, ahányan készen vannak, a többi csukva', vis('.xcal') and kesz >= 1 and cs.locator('.xhouse .flap.open').count() == kesz and cs.locator('.xhouse .flap').count() == 10 and cs.locator('.xhouse .flap.open .inner img').count() == kesz and cs.locator('.xhouse .flap.closed .inner img').count() == 0)
    ok('adventi ház: mind a tíz névtábla kint van', cs.locator('.xhouse .plaque').count() == 10 and cs.locator('.xhouse .plaque.open').count() == kesz)
    ok('karácsonyfa: tíz dísz, tíz szaloncukor, 28 égő', vis('.xtree') and cs.locator('.tree-stage .orn').count() == 10 and cs.locator('.tree-stage .szc').count() == 10 and cs.locator('.tree-stage .bulb').count() == 28 and 0 < cs.locator('.tree-stage .bulb.on').count() <= 28)
    cs.click('.tree-stage .szc >> nth=0', force=True); cs.wait_for_timeout(200)
    ok('karácsonyfa: a kibontott szaloncukor üzenetet ad, és eltűnik a fáról', len(cs.inner_text('.xfort').strip()) > 12 and cs.locator('.tree-stage .szc').count() == 9 and '9 szaloncukor maradt' in txt(cs))
    cs.click('[data-act="treereset"]'); cs.wait_for_timeout(200); ok('karácsonyfa: alaphelyzetbe állítható', cs.locator('.tree-stage .szc').count() == 10 and cs.inner_text('.xfort').strip() == '')
    cs.bring_to_front(); cs.evaluate("document.querySelectorAll('.tree-stage .orn')[3].scrollIntoView({block: 'center', behavior: 'instant'})"); cs.wait_for_timeout(400); bb = cs.locator('.tree-stage .orn >> nth=3').bounding_box(); cs.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); cs.mouse.down(); cs.mouse.up()
    import re as _re; _amp = 0.0
    for _ in range(6):
        cs.wait_for_timeout(45); _m = _re.search(r'rotate\((-?[0-9.]+)deg\)', cs.evaluate("document.querySelectorAll('.tree-stage .orn')[3].style.transform") or ''); _amp = max(_amp, abs(float(_m.group(1))) if _m else 0.0)
    ok('karácsonyfa: a meglökött dísz kileng', _amp > 2)
    cs.click('#xmasbtn'); cs.wait_for_timeout(200); ok('InnoXmas kikapcsolva: a nyitókép, a ház, a fa és a csapatkép eltűnik', not vis('.xhero') and not vis('.xteam') and not vis('.xduo')); cs.click('#xmasbtn'); cs.wait_for_timeout(200)
    vg = page('Vendég'); ok('Vendég: a kezdőlap elmagyarázza a közös belépőt', 'Vendégként csatlakozol' in txt(vg)); go(vg, 'kitoltes'); ok('Vendég: nincs kitöltése', 'Találkozunk a napon' in txt(vg))
    dr = host.evaluate("['trio','pair','tab','red'].map(k => makeDraw(k).flat())")
    ok('a vendég nem kerül sorsolásba', all('vendeg' not in d for d in dr) and len(dr[0]) == 10 and len(dr[1]) == 10)

    # --- lezárás, a nap indítása ---
    host.click('[data-act=phase][data-v=lezarva]'); yes(host)
    go(cs, 'kitoltes'); cs.wait_for_timeout(400); ok('lezárás után a mezők nem írhatók', cs.is_disabled('.qline input[type=text] >> nth=0'))
    host.click('[data-act=phase][data-v=nap]'); yes(host)
    # --- 1. pecsét ---
    host.click('[data-act=block][data-v="1"]'); host.click('[data-act=seal][data-v="1"]'); yes(host); host.wait_for_timeout(600)
    ok('házigazda: a pecsét után az Év-falra kerül', host.evaluate('location.hash') == '#ev-fal' and 'Tesztelt tétel 123' in txt(host))
    go(cs, 'kezdolap'); cs.wait_for_timeout(900); go(cs, 'ev-fal'); ok('résztvevő: megnyílt az Év-fal', 'Tesztelt tétel 123' in txt(cs))
    go(cs, 'kezdolap')
    ok('kezdőlap: az 1. pecsét után megjelenik „A te 2026-od”', cs.locator('#myyear').count() == 1 and 'A te 2026-od, Csani' .lower() in cs.inner_text('#myyear').lower() and 'tétel' in cs.inner_text('#myyear'))
    go(cs, 'ev-fal')
    ok('Év-fal: a „másképp csinálnánk” sorok név nélkül megjelennek', 'Tesztelt tanulság 456' in cs.inner_text('.redo.wall') and 'Csani' not in cs.inner_text('.redo.wall'))
    ok('Év-fal: az egész éves tétel külön sávban jelenik meg', 'Egész évben' in txt(cs) and cs.locator('.colh').count() == 6)
    cs.click('[data-act=mk] >> nth=0'); cs.wait_for_timeout(500)
    go(cs, 'kitalalod'); ok('a 2. pecsét még zárva', 'még zárva van' in txt(cs))
    # --- 2. pecsét: kitalálod ---
    go(host, 'hazigazda'); host.click('[data-act=block][data-v="3"]'); host.click('[data-act=seal][data-v="2"]'); yes(host); host.wait_for_timeout(500)
    go(cs, 'kitalalod'); cs.wait_for_timeout(600)
    if cs.locator('[data-act=tip]').count(): cs.click('[data-act=tip] >> nth=0'); cs.wait_for_timeout(400)
    hid = host.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'tip' && d.owner !== 'stefanie').length")
    ok('leleplezés előtt más tippje nem jön le', hid == 0)
    host.click('[data-act=reveal]'); host.wait_for_timeout(500); ok('leleplezés: név és feladat látszik', 'kedvence:' in txt(host))
    # --- 3. pecsét: szavazás ---
    go(host, 'hazigazda'); host.click('[data-act=seal][data-v="3"]'); yes(host); host.wait_for_timeout(400)
    host.click('[data-act=vote-open]'); host.wait_for_timeout(500)
    go(cs, 'kozos-siker'); cs.wait_for_timeout(500)
    cs.click('[data-act=unvote]:not([disabled]) >> nth=0'); cs.wait_for_timeout(400); ok('pont visszavehető', '1 pontod maradt' in txt(cs))
    cs.click('[data-act=vote]:not([disabled]) >> nth=0'); cs.wait_for_timeout(400); ok('három pont után elfogy', '0 pontod maradt' in txt(cs) and cs.locator('[data-act=vote]:not([disabled])').count() == 0)
    go(beni, 'kozos-siker'); beni.wait_for_timeout(400); ok('Beni nem szavaz a közös sikerről', beni.is_disabled('[data-act=vote] >> nth=0'))
    ok('szavazás közben más szavazata nem jön le', host.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'vote' && d.owner !== 'stefanie').length") == 0)
    host.click('[data-act=vote-close]'); yes(host); ok('lezárás után eredmény', 'Végeredmény' in txt(host))
    # --- 4. pecsét: köszönetek ---
    go(host, 'hazigazda'); host.click('[data-act=block][data-v="4"]'); host.click('[data-act=seal][data-v="4"]'); yes(host); host.wait_for_timeout(500)
    ok('4. pecsét után, léptetés előtt egy köszönet sem jön le a résztvevőnek', cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'kudos' && d.owner !== 'csani').length") == 0)
    ok('köszönetfal: az új kolléga is kap borítékot', host.locator('.env').count() == 10 and 'Beni' in host.inner_text('.envs'))
    host.click('.env >> nth=3'); host.wait_for_timeout(300); host.click('[data-act=env-next]'); host.wait_for_timeout(700)
    ok('házigazda: az első üzenet megjelenik szöveggel', host.locator('.kq blockquote').count() == 1 and '…' not in host.inner_text('.kq blockquote'))
    go(cs, 'koszonetfal'); cs.wait_for_timeout(700); ok('résztvevő: ugyanazt a borítékot látja', 'Csani borítékja' in txt(cs) and cs.locator('.kq').count() == 1)
    ok('csak a megnyitott üzenet jön le', cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'kudos' && d.key === 'csani').length") == 1)
    host.keyboard.press('ArrowRight'); host.wait_for_timeout(500); ok('a → billentyű léptet', host.locator('.dots i.on').count() == 2)
    # --- 5–7. pecsét, kérés-lap ---
    go(host, 'hazigazda'); host.click('[data-act=block][data-v="6"]')
    for n in (5, 6): host.click('[data-act=seal][data-v="%d"]' % n); yes(host); host.wait_for_timeout(300); go(host, 'hazigazda')
    go(cs, 'cimlap'); cs.wait_for_timeout(600); ok('címlap: az új kolléga két válasza megjelenik', 'új kollégánk: beni' in txt(cs).lower() and 'Tesztelt fejlődési cél' in txt(cs))
    go(cs, 'fokuszterkep'); cs.wait_for_timeout(400); ok('fókuszok: szófelhő és az új kolléga témája', cs.locator('.words.cloud b').count() > 4 and 'Beni tesztelt témája 789' in txt(cs))
    host.click('[data-act=block][data-v="7"]'); host.click('[data-act=seal][data-v="7"]'); yes(host); host.wait_for_timeout(400)
    go(cs, 'keres-lap'); cs.wait_for_timeout(500); cs.click('[data-act=kl][data-v=asztalok]'); cs.fill('form[data-t=A] input', 'Új kártya Csanitól'); cs.click('form[data-t=A] button'); cs.wait_for_timeout(500)
    cs.click('[data-act=star] >> nth=0'); cs.wait_for_timeout(500)
    host.click('[data-act=kl][data-v=asztalok]'); host.wait_for_timeout(500); ok('a másik fülön megjelenik az új kártya', 'Új kártya Csanitól' in txt(host))
    host.click('[data-act=kl][data-v=lap]'); host.click('[data-act=to-sheet] >> nth=0'); host.wait_for_timeout(500)
    cs.click('[data-act=kl][data-v=lap]'); cs.wait_for_timeout(500); ok('a Kérés-lap sora a résztvevőnél is megjelenik', cs.locator('textarea[data-sh=req]').count() == 1)
    # --- piactér, levél ---
    go(cs, 'piacter'); cs.wait_for_timeout(300); ok('felfedés előtt más zsetonja nem jön le', cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'claim' && d.owner !== 'csani').length") == 0)
    go(beni, 'piacter'); beni.wait_for_timeout(400); ok('Beni nem tehet „vezetném” zsetont', beni.is_disabled('[data-act=claim][data-k=lead] >> nth=0') and not beni.is_disabled('[data-act=claim][data-k=pair] >> nth=0'))
    go(vg, 'piacter'); vg.wait_for_timeout(400); ok('Vendég: tehet zsetont, de a létszámba nem számít', not vg.is_disabled('[data-act=claim][data-k=pair] >> nth=0') and vg.is_disabled('[data-act=claim][data-k=lead] >> nth=0') and '/ 10 ember' in txt(vg))
    go(host, 'piacter'); host.click('[data-act=market-show]'); yes(host); cs.wait_for_timeout(600); ok('felfedés után látszanak a zsetonok', 'rejtve' not in txt(cs))
    go(cs, 'level'); cs.fill('#letter', 'Kedves jövőbeli én, ez egy tesztlevél.'); cs.wait_for_timeout(900); cs.click('[data-act=letter-seal]'); yes(cs)
    ok('a levél lepecsételve', 'Lepecsételve' in txt(cs))
    ok('a házigazda nem kapja meg más levelét', host.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'letter' && d.owner !== 'stefanie').length") == 0)
    go(cs, 'egy-szo'); cs.fill('#word-b', 'lendület'); cs.keyboard.press('Tab'); cs.wait_for_timeout(900); go(host, 'egy-szo'); host.wait_for_timeout(300); ok('az „egy szó” a másik fülön is megjelenik', 'lendület' in txt(host))
    # --- a nap lezárása ---
    go(host, 'hazigazda'); host.click('[data-act=phase][data-v=utana]'); yes(host)
    go(host, 'osszefoglalo'); ok('összefoglaló elkészül', 'A nap egy oldalon' in txt(host))
    go(cs, 'koszonetfal'); cs.wait_for_timeout(700)
    ok('a nap után a címzett a teljes lapját kapja meg', cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'kudos' && d.key === 'csani').length") == 7)
    go(cs, 'kezdolap'); cs.evaluate("window.print = () => { window.__printed = (window.__printed || 0) + 1; }; 0"); cs.click('[data-act=print][data-v=mine]'); cs.wait_for_timeout(300)
    ok('saját lap: a neki írt üzenetek és a saját válaszai egy nyomtatható lapon', cs.locator('#print .pr-mine blockquote').count() == 7 and 'Tesztelt tétel 123' in cs.inner_text('#print') and cs.evaluate('window.__printed') == 1)
    ok('más borítékja a nap után nem jön le', cs.evaluate("async () => (await BE.load()).docs.filter(d => d.kind === 'kudos' && d.key !== 'csani' && d.owner !== 'csani').length") == 0)
    # --- minden nézet, mobil szélesség ---
    # --- nyomtatható lapok ---
    host.evaluate("window.print = () => { window.__printed = (window.__printed || 0) + 1; }; 0")
    go(host, 'osszefoglalo')
    host.click('[data-act=print][data-v=sheet]'); host.wait_for_timeout(200)
    ok('nyomtatás: a Kérés-lap külön lapra kerül, gombok nélkül', host.locator('#print .pr-sheet section').count() == 3 and host.locator('#print button').count() == 0 and host.evaluate('window.__printed') == 1)
    host.click('[data-act=print][data-v=cards]'); host.wait_for_timeout(200)
    ok('nyomtatás: hat fókuszkártya gazdával és öt mezővel', host.locator('#print .pr-cards article').count() == 6 and host.locator('#print .pr-cards article >> nth=0 >> dt').count() == 5)
    host.click('[data-act=print][data-v=all]'); host.wait_for_timeout(1700)
    ok('nyomtatás: a teljes összefoglaló is nyomtatható, a téma utána visszaáll', host.locator('#print .pr-all section').count() >= 4 and host.evaluate("document.documentElement.getAttribute('data-theme')") in (None, 'dark', 'light') and host.locator('#print').is_hidden())
    m = br.new_context(viewport={'width': 390, 'height': 800}, reduced_motion='reduce'); mp = m.new_page(); mp.on('pageerror', lambda e: errs.append('mobil: ' + str(e)))
    mp.goto(URL); mp.wait_for_selector('#me'); mp.select_option('#me', label='Stefanie'); mp.wait_for_timeout(300); mp.click('[data-act=dphase][data-v=utana]'); mp.wait_for_timeout(400)
    mp.evaluate("location.hash = '#kitoltes'"); mp.wait_for_timeout(300)
    ok('mobil: a fókuszmagyarázat csukva indul, de kinyitható', mp.get_attribute('#fhelp', 'open') is None and (mp.click('#fhelp summary') or True) and mp.get_attribute('#fhelp', 'open') is not None)
    for v in ['kezdolap','kitoltes','egy-szo','ev-fal','kitalalod','kozos-siker','koszonetfal','cimlap','fokuszterkep','keres-lap','piacter','level','osszefoglalo','hazigazda']:
        mp.evaluate("v => location.hash = '#' + v", v); mp.wait_for_timeout(200)
        w = mp.evaluate('document.documentElement.scrollWidth')
        ok('mobil, nincs vízszintes görgetés: ' + v, w <= 392)
        if SHOTS and v in ('kezdolap', 'koszonetfal'): mp.screenshot(path=os.path.join(SHOTS, 'm_' + v + '.png'))
    if SHOTS:
        for p, n in ((host, 'host_osszefoglalo'), (cs, 'csani_koszonet')): p.screenshot(path=os.path.join(SHOTS, n + '.png'))
        go(host, 'hazigazda'); host.screenshot(path=os.path.join(SHOTS, 'host.png'), full_page=True)
    br.close()
print('JS-hibák:', errs)
print('SIKERTELEN: %d' % len(fails) if fails or errs else 'MINDEN LÉPÉS SIKERES')
sys.exit(1 if fails or errs else 0)
