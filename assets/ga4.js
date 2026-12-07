/* Google Analytics 4 for xixistrategy.com
   OFF until a Measurement ID is pasted into GA_ID below
   (GA4 > Admin > Data streams > Web > Measurement ID, looks like G-XXXXXXXXXX).

   Privacy defaults (see /privacy.html):
   - Not loaded at all when the browser sends Global Privacy Control or Do Not Track.
   - No advertising storage or ad personalization, anywhere.
   - Analytics cookies expire after about 13 months (default is 2 years).
   - Visitors in the EEA, UK and Switzerland: analytics cookies off (consent mode,
     cookieless measurement only), because the site shows no consent banner.

   Events (all carry placement + label):
     book_call_click   any link to cal.com/xixistrategy. Adds audience
                       (owner, accounting_firm, broker) and service when the
                       button label names one.
     phone_click       tel: links
     email_click       mailto: links
     service_click     service cards labelled svc-*
     outbound_click    any other link to another site
     cta_click         any other element with a data-goatcounter-click label
     booking_confirmed a completed booking: from the cal.com calendar embedded
                       on the page, or from /booked (cal.com "Redirect on
                       booking"). Counted once per tab. Mark it as a key event.
   GoatCounter keeps running next to GA4 and also receives booking-confirmed. */
(function () {
  'use strict';
  var GA_ID = ''; // paste e.g. 'G-ABC123XYZ9' here to switch GA4 on

  var nav = window.navigator || {};
  var optedOut = nav.globalPrivacyControl === true || nav.doNotTrack === '1' || window.doNotTrack === '1';
  var gaOn = /^G-[A-Z0-9]{4,}$/.test(GA_ID) && !optedOut;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (gaOn) {
    window.gtag = gtag;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('consent', 'default', {
      analytics_storage: 'denied',
      region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH']
    });
    gtag('set', 'ads_data_redaction', true);
    gtag('js', new Date());
    gtag('config', GA_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: 34128000 // 395 days (about 13 months) instead of the 2-year default
    });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function send(name, params) {
    if (gaOn) gtag('event', name, params || {});
  }

  /* Booking confirmed: once per tab, whichever signal arrives first. */
  var KEY = 'x11_booking_confirmed';
  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function mark() { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
  function bookingConfirmed(method) {
    if (seen()) return;
    mark();
    send('booking_confirmed', { method: method });
    try {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: 'booking-confirmed', title: 'Booking confirmed (' + method + ')', event: true });
      }
    } catch (e) {}
  }

  /* 1) /booked (cal.com redirect). If it opened inside the embedded calendar,
        move the whole tab to it so the visitor sees the page. */
  var pe = document.querySelector('meta[name="ga-event"]');
  if (pe && pe.content === 'booking_confirmed') {
    if (window.top !== window.self) {
      try { window.top.location.replace(location.href); } catch (e) {}
    } else {
      bookingConfirmed('redirect');
    }
  }

  /* 2) Calendar embedded on the page: cal.com posts booking events to the parent. */
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/([a-z0-9-]+\.)?cal\.com$/i.test(e.origin || '')) return;
    var d = e.data;
    if (!d || typeof d !== 'object' || d.originator !== 'CAL') return;
    var t = String(d.type || '');
    if (t === 'bookingSuccessfulV2' || t === 'bookingSuccessful') bookingConfirmed('embed');
  });

  /* Clicks */
  var AREAS = [['.v-dock', 'dock'], ['.v-drawer', 'drawer'], ['header', 'header'], ['footer', 'footer'], ['[data-hero]', 'hero'], ['.v-hero', 'hero']];
  function placement(el) {
    for (var i = 0; i < AREAS.length; i++) if (el.closest(AREAS[i][0])) return AREAS[i][1];
    var sec = el.closest('section');
    return (sec && (sec.id || sec.getAttribute('aria-labelledby'))) || 'page';
  }
  function audienceOf(label, href) {
    if (/firm|cpa/i.test(label) || /utm_campaign=(accounting-)?firms/i.test(href)) return 'accounting_firm';
    if (/broker/i.test(label) || /utm_campaign=brokers/i.test(href)) return 'broker';
    return 'owner';
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a, button') : null;
    if (!el) return;
    var label = el.getAttribute('data-goatcounter-click') || '';
    var href = el.getAttribute('href') || '';
    var p = { placement: placement(el), label: (label || href).slice(0, 100) };

    if (/cal\.com\/xixistrategy/i.test(href) || label.indexOf('book-call') === 0) {
      p.audience = audienceOf(label, href);
      var svc = label.match(/^book-call-(catch-up|payout|sale-ready)/);
      if (svc) p.service = svc[1];
      send('book_call_click', p);
    } else if (href.indexOf('tel:') === 0 || label === 'phone' || label === 'call-phone') {
      send('phone_click', p);
    } else if (href.indexOf('mailto:') === 0 || label === 'email') {
      send('email_click', p);
    } else if (label.indexOf('svc-') === 0) {
      p.service = label.slice(4);
      send('service_click', p);
    } else if (el.tagName === 'A' && el.hostname && el.hostname !== location.hostname && /^https?:/i.test(el.protocol)) {
      p.link_domain = el.hostname;
      p.link_url = el.href.slice(0, 200);
      send('outbound_click', p);
    } else if (label) {
      send('cta_click', p);
    }
  }, true);
})();
