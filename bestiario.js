/* Bestiario como libro. Vanilla, sin librerias. Textos: JSON #bk-ui (los genera web/build_bestiario.py, EN/ES).
   Modelo: un "pliego" (spread) por vez. Pliego 0 = portada + indice; pliego k = entrada k (izq: retrato, der: datos).
   En movil el pliego es una sola hoja con ambas mitades. Solo se construye el DOM del pliego visible (+ las hojas del giro). */
(function () {
  'use strict';
  var LANG = document.documentElement.lang === 'es' ? 'es' : 'en';
  var ROOT = document.documentElement.getAttribute('data-root') || '';
  var DATA_URLS = [ROOT + 'data/bestiario.json', ROOT + 'data/bestiario.sample.json'];
  var uiEl = document.getElementById('bk-ui');
  var pagesEl = document.getElementById('bk-pages');
  if (!uiEl || !pagesEl) return;
  var UI = JSON.parse(uiEl.textContent);
  var KEY = 'tka-bk-last';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var PIECE = { enemy: 'peon', elite: 'caballo', boss: 'rey', terrain: 'torre' };
  var TYPE_ORDER = { enemy: 0, elite: 1, boss: 2, terrain: 3 };
  var wide = window.matchMedia('(min-width:900px)');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var tabsEl = document.getElementById('bk-tabs'), ribbon = document.getElementById('bk-ribbon'),
    statusEl = document.getElementById('bk-status'), liveEl = document.getElementById('bk-live'),
    bPrev = document.getElementById('bk-prev'), bNext = document.getElementById('bk-next'), bIndex = document.getElementById('bk-index'),
    cPrev = document.getElementById('bk-cprev'), cNext = document.getElementById('bk-cnext');
  var db, E = [], byId = {}, firstOfZone = {}, N = 0, cur = 0, q = '', anim = null, tabBtns = {}, saved = null;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); }
  function icon(name, cls) {
    var s = document.createElementNS(SVGNS, 'svg'), u = document.createElementNS(SVGNS, 'use');
    s.setAttribute('class', 'ic' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    u.setAttribute('href', '#ic-' + name); s.appendChild(u); return s;
  }
  function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function zname(z) { return LANG === 'es' ? z.name_es : (z.name_en || z.name_es); }
  function ename(e) { return LANG === 'es' ? e.name : (e.name_en || e.name); }
  function zoneObj(id) { for (var i = 0; i < db.zones.length; i++) if (db.zones[i].id === id) return db.zones[i]; return null; }
  function zoneName(id) { var z = zoneObj(id); return z ? zname(z) : (id == null ? '' : UI.zone + ' ' + id); }
  function floorName(f) {
    for (var i = 0; i < db.zones.length; i++) {
      var k = (db.zones[i].floors || []).indexOf(f);
      if (k > -1) return zname(db.zones[i]) + ' ' + (k + 1);
    }
    return f;
  }
  function isSecret(e) { return e.status === 'secret'; }
  function hasPortrait(e) { return !!e.sprite && !isSecret(e); }

  /* ---------- carga ---------- */
  function load(i) {
    if (i >= DATA_URLS.length) { pagesEl.textContent = ''; pagesEl.appendChild(el('p', 'bk-load', UI.fail)); return; }
    fetch(DATA_URLS[i]).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(init).catch(function () { load(i + 1); });
  }
  function init(d) {
    db = d;
    E = d.entries.map(function (e, i) { return [e, i]; }).sort(function (a, b) {
      var x = a[0], y = b[0], zx = x.zone == null ? 99 : x.zone, zy = y.zone == null ? 99 : y.zone;
      var rx = isSecret(x) ? 2 : hasPortrait(x) ? 0 : 1, ry = isSecret(y) ? 2 : hasPortrait(y) ? 0 : 1;
      return zx - zy || rx - ry || (TYPE_ORDER[x.type] || 0) - (TYPE_ORDER[y.type] || 0) || a[1] - b[1];
    }).map(function (x) { return x[0]; });
    N = E.length;
    E.forEach(function (e, i) { byId[e.id] = i + 1; if (!(e.zone in firstOfZone)) firstOfZone[e.zone] = i + 1; });
    buildTabs();
    saved = store();   // marcapaginas: la ultima ficha de la visita anterior
    q = new URLSearchParams(location.search).get('q') || '';
    var s = fromURL();
    cur = s == null ? 0 : s;
    renderStatic();
    afterMove(true);
    bind();
  }

  /* ---------- URL ---------- */
  function fromURL() {
    var h = location.hash, m = h.match(/^#e=(.+)$/), p = new URLSearchParams(location.search), id = null;
    if (m) { try { id = decodeURIComponent(m[1]); } catch (x) { id = null; } } else if (p.get('e')) id = p.get('e');
    if (id && byId[id]) return byId[id];
    if (/^#(index|indice)$/.test(h)) return 0;
    var z = p.get('zone');   // enlaces antiguos del buscador: ?zone=2
    if (z && firstOfZone[z]) return firstOfZone[z];
    return null;
  }
  function writeURL() {
    var s = cur === 0 && q ? '?q=' + encodeURIComponent(q) : '';
    var h = cur === 0 ? '#index' : '#e=' + encodeURIComponent(E[cur - 1].id);
    try { history.replaceState(null, '', location.pathname + s + h); } catch (x) { /* sin historial */ }
  }
  function store(v) { try { if (v) localStorage.setItem(KEY, v); else return localStorage.getItem(KEY); } catch (x) { /* sin almacenamiento */ } return null; }

  /* ---------- contenido de las paginas ---------- */
  function half(side, cls) { return el('div', 'half ' + side + (cls ? ' ' + cls : '')); }
  function folio(h, s) { h.appendChild(el('p', 'folio', fmt(UI.folio, { n: h.classList.contains('left') ? 2 * s : 2 * s + 1 }))); }

  function titleHalf() {
    var h = half('left', 'title-page');
    var seal = el('div', 't-seal'); seal.setAttribute('aria-hidden', 'true'); seal.appendChild(icon('secret')); h.appendChild(seal);
    h.appendChild(el('p', 't-eye', UI.eyebrow));
    h.appendChild(el('p', 't-title', UI.title));
    var orn = el('div', 't-orn'); orn.setAttribute('aria-hidden', 'true'); h.appendChild(orn);
    h.appendChild(el('p', 't-lead', UI.lead));
    var f = el('form', 't-search'); f.setAttribute('role', 'search');
    f.addEventListener('submit', function (ev) { ev.preventDefault(); });
    var lb = el('label', null, UI.searchLabel); lb.setAttribute('for', 'bk-q');
    var box = el('div', 'box'), inp = el('input'); inp.id = 'bk-q'; inp.type = 'search'; inp.placeholder = UI.searchPh; inp.value = q; inp.autocomplete = 'off';
    inp.addEventListener('input', function () { q = inp.value; writeURL(); refreshIndex(); });
    box.appendChild(icon('search')); box.appendChild(inp); f.appendChild(lb); f.appendChild(box); h.appendChild(f);
    h.appendChild(el('p', 't-hint', UI.hint));
    h.appendChild(el('p', 't-count', fmt(UI.count, { n: N, s: E.filter(isSecret).length })));
    folio(h, 0);
    return h;
  }
  function matches(e) {
    var s = norm(q.trim());
    if (!s) return true;
    if (isSecret(e)) return false;
    return norm(e.name + ' ' + (e.name_en || '') + ' ' + (e.description_en || '') + ' ' + (e.description_es || '')).indexOf(s) > -1;
  }
  function indexLine(e) {
    var i = byId[e.id], a = el('a', isSecret(e) ? 'sealed' : '');
    a.href = '#e=' + encodeURIComponent(e.id);
    if (i === cur) a.classList.add('cur');
    if (!isSecret(e)) a.appendChild(icon(e.type));
    a.appendChild(el('span', 'n', isSecret(e) ? '???' : ename(e)));
    var d = el('i', 'dots'); d.setAttribute('aria-hidden', 'true'); a.appendChild(d);
    a.appendChild(el('span', 'p', fmt(UI.folio, { n: 2 * i })));
    var li = el('li'); li.appendChild(a); return li;
  }
  function fillIndex(box) {
    box.textContent = '';
    var list = E.filter(matches);
    if (q.trim()) box.appendChild(el('p', 'ix-count', fmt(UI.results, { n: list.length })));
    if (!list.length) { box.appendChild(el('p', 'none', UI.none)); return; }
    var zs = [];
    list.forEach(function (e) { if (zs.indexOf(e.zone) < 0) zs.push(e.zone); });
    zs.forEach(function (z) {
      var h3 = el('h3'), items = list.filter(function (e) { return e.zone === z; });
      h3.appendChild(document.createTextNode(UI.zone + ' ' + z + ' · ' + zoneName(z)));
      h3.appendChild(el('span', null, String(items.length)));
      box.appendChild(h3);
      var ol = el('ol'); items.forEach(function (e) { ol.appendChild(indexLine(e)); }); box.appendChild(ol);
    });
  }
  function indexHalf() {
    var h = half('right', 'ix');
    var nav = el('nav'); nav.setAttribute('aria-label', UI.index);
    var box = el('div', 'ix-box'); nav.appendChild(box); h.appendChild(nav);
    fillIndex(box);
    h.appendChild(el('p', 'folio', fmt(UI.folio, { n: 1 })));
    return h;
  }
  function refreshIndex() {
    var bs = pagesEl.querySelectorAll('.ix-box');
    for (var i = 0; i < bs.length; i++) if (!bs[i].closest('.bk-leaf')) fillIndex(bs[i]);
  }

  function plate(e) {
    var p = el('div', 'plate');
    if (isSecret(e)) {
      p.classList.add('sealed'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', UI.sealed);
      [[8, 14, 7, 6], [60, 62, 9, 7], [70, 8, 6, 8], [22, 70, 8, 6], [44, 36, 5, 4]].forEach(function (b) {
        var k = el('i', 'blot'); k.style.cssText = 'left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + 'rem;height:' + b[3] + 'rem'; p.appendChild(k);
      });
      var s = el('div', 'seal'); s.appendChild(icon('secret')); p.appendChild(s);
      return p;
    }
    if (hasPortrait(e)) {
      p.appendChild(el('div', 'ped'));
      var im = new Image(); im.alt = fmt(UI.portrait, { name: ename(e) }); im.decoding = 'async'; im.src = ROOT + e.sprite;
      var target = wide.matches ? 250 : 140;
      im.onload = function () {
        var k = Math.max(1, Math.min(6, Math.floor(target / im.naturalHeight)));
        im.width = im.naturalWidth * k; im.height = im.naturalHeight * k;
      };
      im.onerror = function () { p.classList.add('sketch'); p.textContent = ''; sketch(p, e); };
      p.appendChild(im);
    } else { p.classList.add('sketch'); sketch(p, e); }
    return p;
  }
  function sketch(p, e) {
    var pc = el('span', 'pc pc-' + (PIECE[e.type] || 'peon') + ' static'); pc.setAttribute('aria-hidden', 'true');
    pc.style.setProperty('--k', wide.matches ? 4 : 2.5);
    p.appendChild(pc);
    p.appendChild(el('p', 'note', UI.sketch));
  }
  function leftHalf(s) {
    var e = E[s - 1], h = half('left'), sec = isSecret(e);
    var run = el('p', 'run');
    run.appendChild(el('span', null, sec ? '???' : UI.zone + ' ' + e.zone + ' · ' + zoneName(e.zone)));
    h.appendChild(run);
    h.appendChild(plate(e));
    var c = el('div', 'cartela' + (sec ? ' sealed' : ''));
    c.appendChild(el('h2', null, sec ? '???' : ename(e)));
    if (LANG === 'en' && !sec && e.name_en && e.name_en !== e.name) {
      var o = el('span', 'orig'); o.appendChild(document.createTextNode(UI.original + ': '));
      var nn = el('span', null, e.name); nn.lang = 'es'; o.appendChild(nn); c.appendChild(o);
    }
    h.appendChild(c);
    folio(h, s);
    return h;
  }
  function rightHalf(s) {
    var e = E[s - 1], h = half('right'), sec = isSecret(e);
    var top = el('div', 'top'), mark = el('div', 'mark'); mark.setAttribute('aria-hidden', 'true'); mark.appendChild(icon(sec ? 'secret' : e.type)); top.appendChild(mark);
    h.appendChild(top);
    if (sec) {
      top.appendChild(el('p', 'kind', '???'));
      h.appendChild(el('p', 'bk-sr', UI.sealed));
      ['??? ?????? ???', '???? ?? ??????? ???', '?? ??????? ????'].forEach(function (t) {
        var r = el('p', 'redact', t); r.setAttribute('aria-hidden', 'true'); h.appendChild(r);
      });
      [[12, 28, 8, 5], [58, 52, 10, 6]].forEach(function (b) {
        var st = el('i', 'stain'); st.setAttribute('aria-hidden', 'true'); st.style.cssText = 'left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + 'rem;height:' + b[3] + 'rem'; h.appendChild(st);
      });
      folio(h, s);
      return h;
    }
    top.appendChild(el('p', 'kind', UI.kinds[e.type] || e.type));
    var D = LANG === 'es' ? [e.description_es, e.description_en] : [e.description_en, e.description_es];
    var B = LANG === 'es' ? [e.behavior_es, e.behavior_en] : [e.behavior_en, e.behavior_es];
    top.appendChild(el('p', 'desc', D[0] || D[1] || ''));
    if (B[0] || B[1]) { h.appendChild(el('h3', 'sec', UI.behaviour)); h.appendChild(el('p', 'beh', B[0] || B[1])); }
    if (e.stats) {
      h.appendChild(el('h3', 'sec', UI.stats));
      var ul = el('ul', 'stats');
      ['hp', 'ap', 'damage'].forEach(function (k) {
        if (e.stats[k] == null) return;
        var li = el('li', 'st-' + k); li.title = UI[k + 'L'];
        li.appendChild(icon(k)); li.appendChild(el('span', null, UI[k] + ' ' + e.stats[k]));
        li.appendChild(el('span', 'bk-sr', ' (' + UI[k + 'L'] + ')'));
        ul.appendChild(li);
      });
      h.appendChild(ul);
    }
    if (e.floors && e.floors.length) {
      h.appendChild(el('h3', 'sec', UI.floors));
      var cu = el('ul', 'chips'); e.floors.forEach(function (f) { cu.appendChild(el('li', null, floorName(f))); }); h.appendChild(cu);
    }
    folio(h, s);
    return h;
  }
  function halves(s) { return s === 0 ? [titleHalf(), indexHalf()] : [leftHalf(s), rightHalf(s)]; }
  function page(cls, hs) {
    var p = el('div', 'bk-pg ' + cls);
    hs.forEach(function (h) { p.appendChild(h); });
    return p;
  }
  /* una pagina visible: lado 'left'|'right' (escritorio) o la hoja completa 'sheet' (movil) */
  function buildPage(s, which) {
    var hs = halves(s);
    if (which === 'sheet') return page('sheet pg-sheet', hs);
    return page(which, [hs[which === 'left' ? 0 : 1]]);
  }

  /* ---------- pintado estatico ---------- */
  function renderStatic() {
    pagesEl.className = 'bk-pages ' + (wide.matches ? 'wide' : 'narrow');
    pagesEl.textContent = '';
    if (wide.matches) { pagesEl.appendChild(buildPage(cur, 'left')); pagesEl.appendChild(buildPage(cur, 'right')); }
    else pagesEl.appendChild(buildPage(cur, 'sheet'));
    preload(cur - 1); preload(cur + 1);
  }
  function preload(s) {
    if (s < 1 || s > N) return;
    var e = E[s - 1];
    if (hasPortrait(e)) { var i = new Image(); i.src = ROOT + e.sprite; }
  }

  /* ---------- tabs, cinta, barra ---------- */
  function buildTabs() {
    db.zones.forEach(function (z) {
      if (!(z.id in firstOfZone)) return;
      var b = el('button', 'bk-tab'); b.type = 'button'; b.setAttribute('data-z', z.id);
      b.setAttribute('aria-label', fmt(UI.tab, { n: z.id, name: zname(z) }));
      b.appendChild(el('b', null, String(z.id))); b.appendChild(el('span', null, zname(z)));
      b.addEventListener('click', function () { go(firstOfZone[z.id], true); });
      tabsEl.appendChild(b); tabBtns[z.id] = b;
    });
  }
  function afterMove(first) {
    var e = cur ? E[cur - 1] : null;
    Object.keys(tabBtns).forEach(function (z) {
      if (e && String(e.zone) === z) tabBtns[z].setAttribute('aria-current', 'true'); else tabBtns[z].removeAttribute('aria-current');
    });
    bPrev.disabled = cPrev.disabled = cur <= 0; bNext.disabled = cNext.disabled = cur >= N;
    statusEl.textContent = fmt(UI.pageOf, { a: cur + 1, b: N + 1 });
    var le = saved && byId[saved] ? E[byId[saved] - 1] : null;
    if (e) store(e.id);
    if (le && (!e || le.id !== e.id)) {
      var t = fmt(UI.ribbon, { name: isSecret(le) ? '???' : ename(le) });
      ribbon.hidden = false; ribbon.title = t; ribbon.setAttribute('aria-label', t); ribbon.firstChild.textContent = t; ribbon.setAttribute('data-id', le.id);
    } else ribbon.hidden = true;
    if (!first) liveEl.textContent = e ? fmt(isSecret(e) ? UI.sealedLive : UI.entryLive, { name: ename(e), a: cur + 1, b: N + 1 }) : UI.indexLive;
    writeURL();
  }

  /* ---------- giro ---------- */
  function finishAnim() { if (anim) { var a = anim; anim = null; a(); } }
  function focusBook() { try { pagesEl.focus({ preventScroll: true }); } catch (x) { pagesEl.focus(); } }
  function go(to, force) {
    to = Math.max(0, Math.min(N, to));
    finishAnim();
    if (to === cur) return;
    var from = cur, inside = pagesEl.contains(document.activeElement) || force;
    cur = to;
    afterMove(false);
    function done() { renderStatic(); if (inside) focusBook(); }
    if (rm.matches || !pagesEl.animate) {
      renderStatic(); if (inside) focusBook();
      if (pagesEl.animate) pagesEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      return;
    }
    flip(from, to, done);
  }
  function flip(from, to, done) {
    var a = Math.min(from, to), b = Math.max(from, to), fwd = to > from, w = wide.matches;
    pagesEl.textContent = '';
    var leaf = el('div', 'bk-leaf'), front, back;
    leaf.setAttribute('aria-hidden', 'true');
    if (w) {
      pagesEl.appendChild(buildPage(a, 'left')); pagesEl.appendChild(buildPage(b, 'right'));
      front = buildPage(a, 'right'); back = buildPage(b, 'left');
    } else {
      pagesEl.appendChild(buildPage(b, 'sheet'));
      front = buildPage(a, 'sheet'); back = el('div', 'bk-pg blank');
    }
    back.classList.add('back');
    [front, back].forEach(function (f) { f.setAttribute('inert', ''); f.appendChild(el('div', 'sh')); });
    leaf.appendChild(front); leaf.appendChild(back); pagesEl.appendChild(leaf);
    var opt = { duration: 760, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards', direction: fwd ? 'normal' : 'reverse' };
    var ra = leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], opt);
    front.lastChild.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], opt);
    back.lastChild.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], opt);
    var finished = false;
    function end() { if (finished) return; finished = true; anim = null; done(); }
    anim = end;
    ra.onfinish = end;
  }

  /* ---------- eventos ---------- */
  function bind() {
    bPrev.addEventListener('click', function () { go(cur - 1); });
    cPrev.addEventListener('click', function () { go(cur - 1); });
    bNext.addEventListener('click', function () { go(cur + 1); });
    cNext.addEventListener('click', function () { go(cur + 1); });
    bIndex.addEventListener('click', function () { go(0, true); });
    ribbon.addEventListener('click', function () { var i = byId[ribbon.getAttribute('data-id')]; if (i) go(i, true); });
    pagesEl.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('.ix a');
      if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
      var m = a.getAttribute('href').match(/^#e=(.+)$/);
      if (m) { ev.preventDefault(); go(byId[decodeURIComponent(m[1])], true); }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      var t = ev.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (ev.key === 'ArrowRight') { ev.preventDefault(); go(cur + 1); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(cur - 1); }
    });
    window.addEventListener('hashchange', function () { var s = fromURL(); if (s != null && s !== cur) go(s); });
    var relayout = function () { finishAnim(); renderStatic(); };
    if (wide.addEventListener) wide.addEventListener('change', relayout); else wide.addListener(relayout);
    // deslizar (tactil): horizontal claro
    var sx = 0, sy = 0, st = 0, sid = null;
    pagesEl.addEventListener('pointerdown', function (ev) { if (ev.pointerType === 'mouse') return; sx = ev.clientX; sy = ev.clientY; st = Date.now(); sid = ev.pointerId; });
    pagesEl.addEventListener('pointerup', function (ev) {
      if (sid !== ev.pointerId) return; sid = null;
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - st < 900) go(cur + (dx < 0 ? 1 : -1));
    });
    pagesEl.addEventListener('pointercancel', function () { sid = null; });
  }
  load(0);
})();
