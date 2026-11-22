/* Efectos del taller: aparicion al scroll, fondos diferidos y piezas con idle al tocar. Sin parallax ni polvo: el Taller solo se anima por CSS.
   Todo es opcional: sin JS la web es completa. El movimiento ambiental es CSS (siempre activo, atenuado con prefers-reduced-motion). Sin cookies, sin red. */
(function () {
  'use strict';
  var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // 1) Aparicion y fondos diferidos
  var nodes = $('.reveal,.lazybg');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in', 'seen'); io.unobserve(e.target); }
      });
    }, { rootMargin: '250px 0px -4% 0px' });
    nodes.forEach(function (n) { io.observe(n); });
  } else nodes.forEach(function (n) { n.classList.add('in', 'seen'); });

  // 2) Piezas: quietas; con raton/teclado el CSS las anima en hover/foco. Al tocar (movil) reproducen su idle unos segundos y paran
  //    solas o al tocar fuera (en tactil el hover CSS esta desactivado para que no se quede pegado).
  {
    var cur = null, timer = 0;
    function stop() { clearTimeout(timer); if (cur) { cur.classList.remove('play'); cur = null; } }
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      var host = e.target.closest ? e.target.closest('.piezas li,.pc') : null;
      var p = host && (host.classList.contains('pc') ? host : host.querySelector('.pc'));
      if (!p) { stop(); return; }
      if (p === cur) { stop(); return; }
      stop(); cur = p; p.classList.add('play'); timer = setTimeout(stop, 2600);
    }, { passive: true });
    document.addEventListener('scroll', stop, { passive: true });
  }
})();
