/* v8 home motion: scroll-linked scenes. Reduced motion: everything shows in its finished state. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  function counts() {
    var els = $$('[data-count]');
    if (reduce || !('IntersectionObserver' in window)) return;
    els.forEach(function (el) { el.textContent = '0'; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var el = e.target, end = +el.getAttribute('data-count'), t0 = performance.now() + 250, dur = 1500;
        (function tick(now) {
          var k = Math.min(1, Math.max(0, (now - t0) / dur));
          el.textContent = Math.round(end * (1 - Math.pow(1 - k, 4)));
          if (k < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: .4 });
    els.forEach(function (el) { io.observe(el); });
  }

  function strip() {
    var panels = $$('.s-panel');
    function act(p) { panels.forEach(function (x) { x.classList.toggle('is-active', x === p); }); }
    panels.forEach(function (p) {
      p.addEventListener('pointerenter', function () { if (fine) act(p); });
      p.addEventListener('focusin', function () { act(p); });
    });
  }

  function tilt() {
    if (reduce || !fine) return;
    $$('.s-tier').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg');
        c.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg');
        c.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      });
      c.addEventListener('pointerleave', function () { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
  }


  // ---- v9 layer: smooth scroll, cursor, magnetic buttons, hero parallax (motion allowed only) ----
  function smooth() {
    if (!window.Lenis) return;
    try { window.__lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, anchors: true, autoRaf: true }); } catch (e) {}
  }
  function cursor() {
    if (!fine) return;
    var c = $('.s-cursor'); if (!c) return;
    var x = -100, y = -100, tx = -100, ty = -100, live = false;
    addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!live) { live = true; x = tx; y = ty; requestAnimationFrame(step); }
      var t = e.target.closest ? e.target : null;
      var view = t && t.closest('.s-panel-link');
      var link = t && t.closest('a, button, summary, label, input');
      c.classList.toggle('is-view', !!view);
      c.classList.toggle('is-link', !view && !!link);
    }, { passive: true });
    function recheck() {
      var t = document.elementFromPoint(tx, ty); if (!t) return;
      var view = t.closest('.s-panel-link'), link = t.closest('a, button, summary, label, input');
      c.classList.toggle('is-view', !!view); c.classList.toggle('is-link', !view && !!link);
    }
    addEventListener('scroll', function () { if (live) recheck(); }, { passive: true });
    document.addEventListener('pointerleave', function () { c.style.opacity = '0'; });
    document.addEventListener('pointerenter', function () { c.style.opacity = '1'; });
    function step() { x += (tx - x) * 0.2; y += (ty - y) * 0.2; c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; requestAnimationFrame(step); }
  }
  function magnetic() {
    if (!fine) return;
    $$('.s-actions .v-btn, .s-center .v-btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px');
        b.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    });
  }
  function heroAim() {
    if (!fine) return;
    var hero = $('.s-hero'), pic = $('.s-hero-photo picture'); if (!hero || !pic) return;
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      pic.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * -22).toFixed(1) + 'px');
      pic.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * -14).toFixed(1) + 'px');
    });
  }
  function init() {
    var hero = $('.s-hero');
    counts(); strip(); tilt();
    if (reduce || !('IntersectionObserver' in window)) {
      if (hero) hero.classList.add('is-on');
      $$('[data-in]').forEach(function (el) { el.classList.add('is-in'); });
      $$('.s-step').forEach(function (el) { el.classList.add('is-on'); });
      return;
    }
    requestAnimationFrame(function () { if (hero) hero.classList.add('is-on'); });
    smooth(); cursor(); magnetic(); heroAim();

    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target); e.target.classList.add('is-in');
        if (e.target.classList.contains('s-tiers')) setTimeout(function () { e.target.classList.add('is-settled'); }, 1800);
      });
    }, { threshold: .18, rootMargin: '0px 0px -6% 0px' });
    $$('[data-in]').forEach(function (el) { io.observe(el); });

    var tick = $('.s-tick-in');
    var state = $('.s-state'), words = state ? $$('.s-w', state) : [], after = state ? $('.s-state-after', state) : null;
    var how = $('.s-how'), steps = how ? $$('.s-step', how) : [];
    var heroImg = $('.s-hero-photo img'), lana = $('.s-lana-photo img');
    var ticking = false;

    function prog(el, start, end) {
      var r = el.getBoundingClientRect(), vh = innerHeight;
      return Math.min(1, Math.max(0, (vh * start - r.top) / (r.height + vh * (start - end))));
    }

    function frame() {
      ticking = false;
      var vh = innerHeight;
      if (hero && heroImg) {
        var hr = hero.getBoundingClientRect();
        if (hr.bottom > 0) {
          var k = Math.min(1, Math.max(0, -hr.top / hr.height));
          heroImg.style.setProperty('--hy', (k * hr.height * .22).toFixed(1) + 'px');
          heroImg.style.setProperty('--hs', (1 + k * .06).toFixed(4));
        }
      }
      if (state) {
        var sr = state.getBoundingClientRect(), span = Math.max(1, sr.height - vh);
        var p = Math.min(1, Math.max(0, -sr.top / (span * .8)));
        state.style.setProperty('--p', p.toFixed(3));
        if (tick && sr.top < vh && sr.bottom > 0) tick.style.setProperty('--tx', (-(vh - sr.top) * 0.55).toFixed(1) + 'px');
        var n = words.length;
        words.forEach(function (w, i) { var o = Math.min(1, Math.max(.14, p * (n + 2) - i)); w.style.setProperty('--o', o.toFixed(3)); });
        if (after) {
          var a = Math.min(1, Math.max(0, (p - .82) / .18));
          after.style.opacity = a.toFixed(3);
          after.style.transform = 'translate3d(0,' + ((1 - a) * 18).toFixed(1) + 'px,0)';
        }
      }
      if (how) {
        var hp = prog(how, .78, .45);
        how.style.setProperty('--p', hp.toFixed(3));
        steps.forEach(function (s, i) { s.classList.toggle('is-on', hp >= i / (steps.length - .2)); });
      }
      if (lana) {
        var fig = lana.closest('figure'), lr = fig.getBoundingClientRect();
        if (lr.bottom > 0 && lr.top < vh) { var c = (lr.top + lr.height / 2 - vh / 2) / vh; lana.style.setProperty('--ly', (-8 - c * 8).toFixed(2) + '%'); }
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    frame();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
