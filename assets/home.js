/* Home page: greeting by visitor location, end of the door intro, and the "Find your path" tabs.
   The worker puts the visitor's state (India) or country on <html data-geo>, e.g. "IN-GJ" or "US",
   from Cloudflare's own request data. No browser location prompt, nothing stored. */
(function () {
  'use strict';
  var d = document, r = d.documentElement;

  var STATES = { GJ: 'Kem cho?', MH: 'Namaskar!', GA: 'Namaskar!', OR: 'Namaskar!', PB: 'Sat Sri Akal!',
    TN: 'Vanakkam!', PY: 'Vanakkam!', KL: 'Namaskaram!', KA: 'Namaskara!', TG: 'Namaskaram!', TS: 'Namaskaram!',
    AP: 'Namaskaram!', WB: 'Nomoshkar!', AS: 'Nomoskar!', RJ: 'Khamma ghani!' };
  var geo = (r.getAttribute('data-geo') || '').toUpperCase();
  var hello = 'Namaste!';
  if (geo.indexOf('IN-') === 0) hello = STATES[geo.slice(3)] || 'Namaste!';
  else if (geo && !/^(US|GB|CA|AU|NZ|AE|SG|IN)$/.test(geo)) hello = 'Hello!';
  var intro = d.querySelector('[data-hello-intro]'), hero = d.querySelector('[data-hello-hero]');
  if (intro) intro.textContent = hello + ' Welcome.';
  if (hero) hero.textContent = hello + ' Come in.';

  // Door intro: the head script starts it and ends it after 4.5 s; a click or key ends it sooner.
  function endIntro() {
    r.classList.remove('hh-play');
    d.removeEventListener('keydown', endIntro);
  }
  if (r.classList.contains('hh-play')) {
    var box = d.querySelector('.hh-intro');
    if (box) box.addEventListener('click', endIntro);
    d.addEventListener('keydown', endIntro);
  }

  // Ticker tape: pause and play.
  var tick = d.querySelector('.tick'), tickBtn = d.querySelector('.tick__btn');
  if (tick && tickBtn) {
    tickBtn.hidden = false;
    tickBtn.addEventListener('click', function () {
      var paused = tick.classList.toggle('is-paused');
      tickBtn.setAttribute('aria-label', paused ? 'Play the ticker' : 'Pause the ticker');
      if (!paused) tickBtn.blur(); // focus inside the ticker also holds it still
    });
  }

  // Find your path: one panel at a time.
  var tabs = d.querySelectorAll('.hh-tabs [role=tab]');
  function show(tab) {
    Array.prototype.forEach.call(tabs, function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var p = d.getElementById(t.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
  }
  Array.prototype.forEach.call(tabs, function (t, i) {
    t.addEventListener('click', function () { show(t); });
    t.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!k) return;
      var n = tabs[(i + k + tabs.length) % tabs.length];
      show(n); n.focus();
    });
  });
  if (tabs.length) show(tabs[0]);

  // "Ask RBGPT" opens the help chat.
  d.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-ask-rbgpt]')) return;
    var fab = d.querySelector('.rbc-fab');
    if (fab) fab.click(); else location.href = 'contact';
  });
})();
