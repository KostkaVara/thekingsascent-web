/* Selector de idioma y aviso opcional. Sin cookies; solo localStorage para recordar el descarte. Nunca redirige. */
(function () {
  'use strict';
  var KEY = 'tka-lang-hint';
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* sin almacenamiento: el aviso reaparece */ } }
  // El selector conserva filtros (?query) y ficha (#hash) del bestiario al cambiar de idioma
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[data-lang-switch]');
    if (!a) return;
    set();
    a.href = a.href.split(/[?#]/)[0] + location.search + location.hash;
  });
  var hint = document.getElementById('lang-hint');
  if (!hint || get()) return;
  var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
  if (!/^es\b/i.test(langs[0] || '')) return;
  hint.hidden = false;
  hint.querySelector('button').addEventListener('click', function () { set(); hint.hidden = true; });
})();
