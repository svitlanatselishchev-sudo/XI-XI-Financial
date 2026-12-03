/* v10 partners: copy-to-clipboard for the broker intro text */
(function () {
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
    var src = document.getElementById(btn.getAttribute('data-copy-target'));
    var status = document.getElementById(btn.getAttribute('data-copy-status'));
    if (!src) return;
    btn.addEventListener('click', function () {
      var text = (src.innerText || src.textContent).replace(/\s+/g, ' ').trim();
      copyText(text).then(function () {
        if (status) status.textContent = 'Copied. Paste it into your text or email.';
        if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'copy-seller-intro', title: 'Copy seller intro', event: true });
      }, function () {
        if (status) status.textContent = 'Select the text above and copy it.';
      });
    });
  });
})();
