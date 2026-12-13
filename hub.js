/* Beágyazás elleni védelem: az oldal más oldal keretében nem használható (rákattintatásos támadás ellen). */
if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href; } catch (e) {} }
/* InnovationHUB vonaltérkép – közös viselkedés: téma-váltó, megjelenés görgetésre, számláló, aktív menüpont, HTML-prezi vezérlés. */
(function () {
  var root = document.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* téma: a gomb [data-ih-theme]; a választást a böngésző megjegyzi, ha tudja */
  function store(v) { try { localStorage.setItem("ih-theme", v); } catch (e) {} }
  function stored() { try { return localStorage.getItem("ih-theme"); } catch (e) { return null; } }
  function isDark() { var t = root.getAttribute("data-theme"); return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
  function label() { document.querySelectorAll("[data-ih-theme] span").forEach(function (s) { s.textContent = isDark() ? "Világos mód" : "Sötét mód"; }); }
  var saved = stored(); if (saved) root.setAttribute("data-theme", saved);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-ih-theme]"); if (!b) return;
    var next = isDark() ? "light" : "dark"; root.setAttribute("data-theme", next); store(next); label();
  });

  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }
  ready(function () {
    label();
    var deck = document.body.classList.contains("deck");
    var scroller = deck ? document.querySelector(".slides") : null;

    /* megjelenés görgetésre: .reveal → .in */
    var rev = [].slice.call(document.querySelectorAll(".reveal, .bars"));
    if (!("IntersectionObserver" in window) || reduce) rev.forEach(function (el) { el.classList.add("in"); });
    else { var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }); }, { root: scroller, threshold: 0.15 }); rev.forEach(function (el) { io.observe(el); }); }

    /* számláló: <b data-count="11429">11 429</b> – a szöveg a végérték, a JS csak felpörgeti */
    var fmt = function (n, d) { return n.toLocaleString("hu-HU", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, " "); };
    var cnt = [].slice.call(document.querySelectorAll("[data-count]"));
    if ("IntersectionObserver" in window && !reduce) {
      var co = new IntersectionObserver(function (es) { es.forEach(function (x) {
        if (!x.isIntersecting) return; co.unobserve(x.target);
        var el = x.target, end = parseFloat(el.getAttribute("data-count")), d = (String(el.getAttribute("data-count")).split(".")[1] || "").length;
        var pre = el.getAttribute("data-pre") || "", suf = el.getAttribute("data-suf") || "", fin = el.textContent, t0 = null;
        function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - p, 3);
          el.textContent = p < 1 ? pre + fmt(end * e, d) + suf : fin; if (p < 1) requestAnimationFrame(step); }
        requestAnimationFrame(step);
      }); }, { root: scroller, threshold: 0.6 });
      cnt.forEach(function (el) { co.observe(el); });
    }

    /* aktív menüpont a felső sávban */
    var links = [].slice.call(document.querySelectorAll(".modesw a[href^='#']"));
    if (links.length && "IntersectionObserver" in window && !deck) {
      var map = {}; links.forEach(function (a) { var s = document.getElementById(a.getAttribute("href").slice(1)); if (s) map[s.id] = a; });
      var no = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { links.forEach(function (a) { a.classList.remove("active"); }); map[x.target.id].classList.add("active"); } }); }, { rootMargin: "-30% 0px -60% 0px" });
      Object.keys(map).forEach(function (id) { no.observe(document.getElementById(id)); });
    }

    /* HTML-prezi: nyilak, szóköz, Home/End, gombok, #dia-N hivatkozás */
    if (deck && scroller) {
      var slides = [].slice.call(scroller.querySelectorAll(".slide")), cur = 0;
      var ctl = document.createElement("div"); ctl.className = "ctl";
      ctl.innerHTML = '<button type="button" aria-label="Előző dia">←</button><span></span><button type="button" aria-label="Következő dia">→</button><button type="button" data-ih-theme aria-label="Világos vagy sötét mód váltása" title="Világos / sötét mód">◐</button>';
      var prog = document.createElement("div"); prog.className = "prog";
      document.body.appendChild(ctl); document.body.appendChild(prog);
      var out = ctl.querySelector("span"), btn = ctl.querySelectorAll("button:not([data-ih-theme])");
      slides.forEach(function (s, i) { s.id = s.id || "dia-" + (i + 1); var pg = s.querySelector(".pg b"); if (pg) pg.textContent = i + 1; });
      function show() { out.textContent = (cur + 1) + " / " + slides.length; prog.style.width = ((cur + 1) / slides.length * 100) + "%"; }
      function go(i) { cur = Math.max(0, Math.min(slides.length - 1, i)); slides[cur].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); show(); }
      btn[0].onclick = function () { go(cur - 1); }; btn[1].onclick = function () { go(cur + 1); };
      document.addEventListener("keydown", function (e) {
        if (e.target.closest && e.target.closest("input, textarea, select")) return;
        if (["ArrowRight", "ArrowDown", "PageDown", " "].indexOf(e.key) > -1) { e.preventDefault(); go(cur + 1); }
        else if (["ArrowLeft", "ArrowUp", "PageUp"].indexOf(e.key) > -1) { e.preventDefault(); go(cur - 1); }
        else if (e.key === "Home") go(0); else if (e.key === "End") go(slides.length - 1);
      });
      if ("IntersectionObserver" in window) { var so = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { cur = slides.indexOf(x.target); show(); } }); }, { root: scroller, threshold: 0.6 }); slides.forEach(function (s) { so.observe(s); }); }
      var m = /^#dia-(\d+)$/.exec(location.hash); if (m) { cur = Math.min(slides.length - 1, parseInt(m[1], 10) - 1); slides[cur].scrollIntoView(); }
      show();
    }
  });
})();
