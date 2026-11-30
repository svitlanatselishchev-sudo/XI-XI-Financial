/* Sale-ready check on the home page. Counts ticked boxes in the browser.
   Nothing is stored or sent anywhere. */
(function () {
  "use strict";
  var box = document.querySelector("[data-sale-check]");
  if (!box) return;
  var inputs = Array.prototype.slice.call(box.querySelectorAll("input[type=checkbox]"));
  var score = box.querySelector("[data-score]");
  var verdict = box.querySelector("[data-verdict]");
  var total = inputs.length;
  var meter = box.querySelector("[data-meter]");
  function update() {
    var n = inputs.filter(function (i) { return i.checked; }).length;
    score.textContent = n;
    if (meter) meter.style.width = (n / total * 100) + "%";
    var msg;
    if (n === total) msg = "Close to sale-ready. A short Tie-Out can confirm it before a buyer looks.";
    else if (n >= total - 2) msg = "A few gaps. These are the questions a buyer is likely to ask, and they’re usually fixable.";
    else if (n >= 2) msg = "Some real work ahead before a buyer looks. That’s exactly the work I do.";
    else msg = "Plenty to fix before a buyer looks. Start with a 15-minute fit call and I’ll tell you what it takes.";
    verdict.textContent = msg;
  }
  inputs.forEach(function (i) { i.addEventListener("change", update); });
})();
