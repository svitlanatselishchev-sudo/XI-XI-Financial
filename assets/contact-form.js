/* Contact form handler (Nov 30, 2026).
   The form posts to Formspree, which emails each message to Lana without
   her address appearing in the page. Until the real form ID replaces
   REPLACE_WITH_FORM_ID in the form's action, submissions are not sent:
   the visitor is shown the booking link instead, so nothing is lost. */
(function () {
  var forms = document.querySelectorAll('form[data-contact-form]');
  if (!forms.length) return;

  // Pre-select the topic from ?topic=broker or ?topic=cpa
  var topic = new URLSearchParams(window.location.search).get('topic');

  forms.forEach(function (form) {
    var status = form.querySelector('[data-form-status]');
    var select = form.querySelector('select[name="topic"]');
    if (topic && select) {
      Array.prototype.forEach.call(select.options, function (o) { if (o.value === topic) select.value = topic; });
    }

    function show(msg) {
      if (!status) return;
      status.innerHTML = msg;
      status.hidden = false;
      status.focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('input[name="_gotcha"]').value) return; // bot
      if (form.action.indexOf('REPLACE_WITH_FORM_ID') !== -1) {
        show('The form isn’t switched on yet. Please <a href="https://cal.com/xixistrategy" target="_blank" rel="noopener">book a 15-minute call</a> or call (772) 210-9957.');
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error('send failed');
          form.reset();
          show('Thank you. Your message reached me, and I’ll reply by email.');
          if (window.goatcounter && window.goatcounter.count) {
            window.goatcounter.count({ path: 'contact-form-sent', title: 'Contact form sent', event: true });
          }
        })
        .catch(function () {
          show('Something went wrong and the message didn’t send. Please try again, or <a href="https://cal.com/xixistrategy" target="_blank" rel="noopener">book a call</a>.');
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = label; }
        });
    });
  });
})();
