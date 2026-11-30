/* v7 motion: reveals, step progress, counting months, photo drift.
   No dependencies. Does nothing when reduced motion is preferred. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function q(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  var marked = q("[data-m]");
  var bands = q(".v-b-empathy, .v-cta");
  var counters = q("[data-count]");
  if (reduce || !("IntersectionObserver" in window)) {
    marked.concat(bands).forEach(function (el) { el.classList.add("is-in", "is-lit"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in", "is-lit");
      io.unobserve(e.target);
    });
  }, { threshold: 0.25 });
  marked.concat(bands).forEach(function (el) { io.observe(el); });

  /* 12 / 24 / 36 count up once */
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      var el = e.target, end = +el.getAttribute("data-count"), t0 = null;
      function step(t) {
        if (!t0) t0 = t;
        var k = Math.min(1, (t - t0) / 1100);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      }
      el.textContent = "0";
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  counters.forEach(function (el) { cio.observe(el); });

  /* Scroll-linked: step progress line, moving type rows, band opening */
  var track = document.querySelector(".v-m-track");
  var steps = document.querySelector(".v-b-chapters");
  var band = document.querySelector("[data-band]");
  var rowA = document.querySelector(".v-m-row--a .v-m-row-in");
  var rowB = document.querySelector(".v-m-row--b .v-m-row-in");
  var ticking = false;
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function frame() {
    var vh = window.innerHeight;
    if (track && steps) {
      var r = steps.getBoundingClientRect();
      track.style.setProperty("--p", clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35)).toFixed(3));
    }
    if (band) {
      var b = band.getBoundingClientRect();
      if (b.bottom > 0 && b.top < vh) {
        var k = clamp((vh - b.top) / (vh * 0.7));
        var ins = Math.round((1 - k) * Math.min(48, window.innerWidth * 0.04));
        band.style.setProperty("--ins", ins + "px");
        band.style.setProperty("--rad", Math.round((1 - k) * 18) + "px");
        var t = (vh - b.top) / (vh + b.height);
        if (rowA) rowA.style.setProperty("--x", (-t * 520).toFixed(1) + "px");
        if (rowB) rowB.style.setProperty("--x", (-420 + t * 520).toFixed(1) + "px");
      }
    }
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  window.addEventListener("resize", frame);
  frame();
})();
