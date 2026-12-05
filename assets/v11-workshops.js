/* v11 workshops hub: EN/UA switch + registration state from workshops/assets/site-data.js.
   Each language keeps its own Stripe link, status and date. No dependencies. */
(function () {
  "use strict";
  var doc = document.documentElement;
  function q(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  var C = window.SITE1111 || { events: {} };
  function ev(id, lang) { var e = (C.events || {})[id]; return e && e[lang] ? e[lang] : {}; }
  function isOpen(e) { return e.status === "open" && !!e.link && /^https:\/\//.test(e.link); }

  function current() { return /\bw-is-en\b/.test(doc.className) ? "en" : "ua"; }

  function apply(lang) {
    doc.className = doc.className.replace(/\bw-is-\w+\b/, "w-is-" + lang);
    doc.setAttribute("lang", lang === "en" ? "en" : "uk");
    doc.setAttribute("data-wl", lang);
    q("[data-set-lang]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === lang ? "true" : "false"); });
    q("[data-ws]").forEach(function (card) {
      card.classList.toggle("is-open", isOpen(ev(card.getAttribute("data-ws"), lang)));
    });
    var t = document.querySelector('meta[name="w-title-' + lang + '"]');
    if (t) document.title = t.getAttribute("content");
  }

  /* Buttons, dates: each language's own entry */
  q("[data-buy]").forEach(function (a) {
    var e = ev(a.getAttribute("data-buy"), a.getAttribute("data-lang"));
    if (isOpen(e)) {
      a.href = e.link; a.target = "_blank"; a.rel = "noopener";
      a.classList.remove("is-soon"); a.removeAttribute("aria-disabled");
    } else {
      a.removeAttribute("href"); a.classList.add("is-soon"); a.setAttribute("aria-disabled", "true");
    }
  });
  q("[data-date]").forEach(function (p) {
    var e = ev(p.getAttribute("data-date"), p.getAttribute("data-lang"));
    if (e.date) { p.textContent = e.date + (e.time ? " · " + e.time : ""); p.hidden = false; } else { p.hidden = true; }
  });

  q("[data-set-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      var lang = b.getAttribute("data-set-lang");
      apply(lang);
      try { history.replaceState(null, "", location.pathname + "?lang=" + lang + location.hash); } catch (err) {}
    });
  });
  apply(current());
})();
