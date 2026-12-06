/* 11:11 Strategy — cinematic hero video (loads only when motion is welcome) */
(function () {
  var v = document.querySelector('.c-hero-video');
  if (!v) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sd = navigator.connection && navigator.connection.saveData;
  if (rm || sd) return;
  var loaded = false;
  function load() {
    if (loaded) return;
    loaded = true;
    var src = v.getAttribute('data-src') || '';
    if (!/^assets\/[a-z0-9-]+\.mp4$/.test(src)) return; /* only our own video files */
    v.setAttribute('src', new URL(src, document.baseURI).href);
    v.load();
  }
  v.addEventListener('playing', function () { v.classList.add('is-playing'); });
  function play() { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  if (!('IntersectionObserver' in window)) { play(); return; }
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) play(); else if (loaded) v.pause(); });
  }, { threshold: 0.15 }).observe(v);
})();
