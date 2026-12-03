/* v9 home behaviour. Reduced motion: no smooth scroll, no autoplay, everything in its finished state. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };

  /* ---- Step player: five tabs with progress bars, advances on its own while in view ---- */
  function steps() {
    var root = $('[data-steps]'); if (!root) return;
    var tabs = $$('.s-tab', root), panels = $$('.s-panel', root), restart = $('[data-restart]', root);
    var cur = 0, t0 = 0, DUR = 5200, playing = false, visible = false, paused = false, done = false, raf = 0;
    function show(i, focus) {
      cur = i;
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.classList.toggle('is-active', on); t.classList.toggle('is-done', k < i);
        t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        $('.s-tab-bar i', t).style.setProperty('--f', k < i ? 1 : 0);
        panels[k].hidden = !on; panels[k].classList.toggle('is-active', on);
      });
      if (focus) tabs[i].focus();
      t0 = performance.now();
    }
    function tick(now) {
      raf = 0;
      if (!playing) return;
      if (!paused && visible) {
        var k = clamp((now - t0) / DUR);
        $('.s-tab-bar i', tabs[cur]).style.setProperty('--f', k.toFixed(3));
        if (k >= 1) {
          if (cur < tabs.length - 1) show(cur + 1);
          else { playing = false; done = true; tabs[cur].classList.add('is-done'); if (restart) restart.hidden = false; return; }
        }
      } else { t0 = now - (parseFloat($('.s-tab-bar i', tabs[cur]).style.getPropertyValue('--f')) || 0) * DUR; }
      raf = requestAnimationFrame(tick);
    }
    function play() { if (reduce || done) return; playing = true; if (!raf) raf = requestAnimationFrame(tick); }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { playing = false; show(i); $('.s-tab-bar i', t).style.setProperty('--f', 1); if (restart) restart.hidden = false; });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
        e.preventDefault(); playing = false; var j = (cur + n + tabs.length) % tabs.length; show(j, true); $('.s-tab-bar i', tabs[j]).style.setProperty('--f', 1); if (restart) restart.hidden = false;
      });
    });
    if (restart) restart.addEventListener('click', function () { restart.hidden = true; done = false; show(0); if (reduce) { $('.s-tab-bar i', tabs[0]).style.setProperty('--f', 1); return; } play(); });
    root.addEventListener('pointerenter', function () { paused = true; });
    root.addEventListener('pointerleave', function () { paused = false; });
    root.addEventListener('focusin', function () { paused = true; });
    root.addEventListener('focusout', function () { paused = false; });
    show(0);
    if (reduce || !('IntersectionObserver' in window)) { $('.s-tab-bar i', tabs[0]).style.setProperty('--f', 1); if (restart) restart.hidden = true; return; }
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) play(); }, { threshold: .45 }).observe(root);
  }

  /* ---- Depth selector: 12 / 24 / 36 months ---- */
  function depths() {
    var meter = $('[data-depths]'); if (!meter) return;
    var data = JSON.parse(meter.getAttribute('data-depths')), btns = $$('.s-seg-btn');
    var f = function (k) { return $('[data-f="' + k + '"]', meter); };
    var bar = $('.s-meter-bar span', meter), num = f('m'), shown = +num.textContent, anim = 0;
    function count(to) {
      if (reduce) { num.textContent = to; shown = to; return; }
      cancelAnimationFrame(anim);
      var from = shown, t0 = performance.now(), dur = 900;
      (function step(now) {
        var k = clamp((now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        shown = Math.round(from + (to - from) * e); num.textContent = shown;
        if (k < 1) anim = requestAnimationFrame(step);
      })(t0);
    }
    function set(i) {
      var d = data[i];
      btns.forEach(function (b, k) { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      f('n').textContent = d.n; f('c').textContent = d.c; f('t').textContent = d.t;
      bar.style.setProperty('--m', (+d.m / 36).toFixed(3));
      count(+d.m);
    }
    btns.forEach(function (b, i) { b.addEventListener('click', function () { set(i); }); });
    bar.style.setProperty('--m', (shown / 36).toFixed(3));
    if (!reduce && fine) {
      meter.addEventListener('pointermove', function (e) {
        var r = meter.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        meter.style.setProperty('--ry', ((x - .5) * 6).toFixed(2) + 'deg'); meter.style.setProperty('--rx', ((.5 - y) * 5).toFixed(2) + 'deg');
      });
      meter.addEventListener('pointerleave', function () { meter.style.setProperty('--rx', '0deg'); meter.style.setProperty('--ry', '0deg'); });
    }
  }

  function init() {
    steps(); depths();
    var hero = $('.s-hero');
    if (reduce || !('IntersectionObserver' in window)) {
      if (hero) hero.classList.add('is-on');
      $$('[data-in]').forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (hero) hero.classList.add('is-on'); }); });
    if (window.Lenis) { try { window.__lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, anchors: { offset: -84 }, autoRaf: true }); } catch (e) {} }

    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.classList.add('is-in'); });
    }, { threshold: .16, rootMargin: '0px 0px -6% 0px' });
    $$('[data-in]').forEach(function (el) { io.observe(el); });

    /* the dial tilts toward the pointer */
    var md = $('.s-hero-sig .md');
    if (fine && hero && md) {
      hero.addEventListener('pointermove', function (e) {
        var r = md.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
        md.style.setProperty('--ty', (dx * 28).toFixed(2) + 'deg'); md.style.setProperty('--tx', (dy * -24).toFixed(2) + 'deg');
      });
      hero.addEventListener('pointerleave', function () { md.style.setProperty('--tx', '0deg'); md.style.setProperty('--ty', '0deg'); });
    }
    /* warm light follows the pointer */
    var light = $('.s-hero-light');
    if (fine && hero && light) hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      light.style.setProperty('--lx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      light.style.setProperty('--ly', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });

    var nav = $('.s-nav'), lastY = scrollY;
    var card = $('.s-hero-card'), copy = $('.s-hero-copy');
    var state = $('.s-state'), words = state ? $$('.s-w', state) : [], after = state ? $('.s-state-after', state) : null;
    var pr = $('.s-principal'), media = pr ? $('.s-principal-media', pr) : null, img = media ? $('img', media) : null, pcopy = pr ? $('.s-principal-copy', pr) : null;
    var wide = matchMedia('(min-width: 901px)');
    var ticking = false;

    function frame() {
      ticking = false;
      var vh = innerHeight, y = scrollY;
      /* nav hides on the way down, returns on the way up */
      if (nav) { var down = y > lastY + 4, up = y < lastY - 4; if (y < 140 || up) nav.classList.remove('is-hidden'); else if (down && !document.body.classList.contains('v-menu-open')) nav.classList.add('is-hidden'); }
      lastY = y;
      /* hero card settles back as you scroll past it */
      if (card) {
        var hr = card.getBoundingClientRect();
        if (hr.bottom > 0) {
          var k = clamp(-hr.top / hr.height);
          card.style.setProperty('--hs', (1 - k * .06).toFixed(4));
          copy.style.setProperty('--hy', (k * -80).toFixed(1) + 'px');
          copy.style.setProperty('--ho', (1 - k * 1.3).toFixed(3));
        }
      }
      /* statement: words light up one by one */
      if (state) {
        var sr = state.getBoundingClientRect(), span = Math.max(1, sr.height - vh);
        var p = clamp((-sr.top + vh * .25) / (span * .85));
        state.style.setProperty('--p', p.toFixed(3));
        var n = words.length;
        words.forEach(function (w, i) { w.style.setProperty('--o', Math.min(1, Math.max(.16, p * (n + 3) - i)).toFixed(3)); });
        if (after) { var a = clamp((p - .8) / .2); after.style.opacity = a.toFixed(3); after.style.transform = 'translate3d(0,' + ((1 - a) * 18).toFixed(1) + 'px,0)'; }
      }
      /* principal: the portrait opens from a card to the full screen, then the copy arrives */
      if (pr && wide.matches) {
        var r = pr.getBoundingClientRect(), total = Math.max(1, r.height - vh);
        var q = clamp((-r.top + vh * .35) / total);
        var o = clamp(q / .45), e = 1 - Math.pow(1 - o, 3);
        media.style.setProperty('--ci', ((1 - e) * 10).toFixed(2) + '%');
        media.style.setProperty('--cx', ((1 - e) * 16).toFixed(2) + '%');
        media.style.setProperty('--cr', ((1 - e) * 32).toFixed(1) + 'px');
        img.style.setProperty('--ps', (1.14 - e * .14).toFixed(4));
        var c = clamp((q - .38) / .22);
        media.style.setProperty('--co', c.toFixed(3));
        pcopy.style.setProperty('--co', c.toFixed(3));
        pcopy.style.setProperty('--cy', ((1 - c) * 40).toFixed(1) + 'px');
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    frame();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
