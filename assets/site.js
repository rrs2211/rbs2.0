/* Shared behaviour: forms via Web3Forms, WhatsApp button, Google profile link. Config lives in config.js. */
(function () {
  'use strict';
  var C = window.RBS || {}, d = document;

  // Forms: posted to Web3Forms with a honeypot and, if enabled, hCaptcha.
  var forms = d.querySelectorAll('form[data-form]');
  if (forms.length && C.web3formsKey && C.hcaptcha) {
    var s = d.createElement('script'); s.src = 'https://web3forms.com/client/script.js'; s.async = true; s.defer = true; d.head.appendChild(s);
  }
  Array.prototype.forEach.call(forms, function (f) {
    var hp = d.createElement('input');
    hp.type = 'checkbox'; hp.name = 'botcheck'; hp.tabIndex = -1; hp.setAttribute('aria-hidden', 'true');
    hp.style.cssText = 'position:absolute;left:-9999px';
    f.appendChild(hp);
    if (C.web3formsKey && C.hcaptcha) {
      var cap = d.createElement('div'); cap.className = 'h-captcha full'; cap.setAttribute('data-captcha', 'true');
      var sb = f.querySelector('button[type=submit]');
      f.insertBefore(cap, sb && sb.parentNode !== f ? sb.parentNode : sb);
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = f.querySelector('.formmsg'), btn = f.querySelector('button[type=submit]');
      var say = function (t) { if (msg) { msg.hidden = false; msg.textContent = t; } };
      if (!C.web3formsKey) { say('This form is not connected yet, so nothing was sent. Please email taxation@rbshah.co.in.'); return; }
      var fd = new FormData(f);
      fd.append('access_key', C.web3formsKey);
      fd.append('subject', (fd.get('_subject') || 'Website form') + ' – ' + d.title);
      fd.append('from_name', 'rbshah.co.in');
      fd.append('page', location.pathname);
      fd.delete('_subject');
      // A CV file is uploaded to our own storage first; the email then carries a private link to it.
      var cvIn = f.querySelector('input[type=file][name=cv]'), cv = cvIn && cvIn.files[0];
      fd.delete('cv');
      if (cv && cv.size > 5 * 1024 * 1024) { say('Please attach a CV under 5 MB.'); return; }
      if (btn) btn.disabled = true;
      say(cv ? 'Uploading your CV…' : 'Sending…');
      var up = cv ? (function () {
        var cf = new FormData(); cf.append('cv', cv);
        return fetch('/api/cv', { method: 'POST', body: cf }).then(function (r) { return r.json(); }).then(function (j) {
          if (!j || !j.success) throw new Error((j && j.message) || 'upload failed');
          fd.append('cv_file', j.name); fd.append('cv_download', j.link); say('Sending…');
        });
      })() : Promise.resolve();
      up.then(function () { return fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }); })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.success) {
            f.reset();
            if (f.getAttribute('data-guide')) {
              say('Thank you. Your guide is ready.');
              var dl = d.createElement('a'); dl.className = 'btn btn--ink dl'; dl.href = f.getAttribute('data-guide'); dl.setAttribute('download', '');
              dl.textContent = 'Download the PDF'; if (msg) msg.appendChild(dl); dl.focus();
            } else say(f.getAttribute('data-thanks') || 'Thank you. Your message has reached us and we will reply by email.');
          }
          else { say('Sorry, that did not go through' + (j && j.message ? ': ' + j.message : '') + '. Please email taxation@rbshah.co.in.'); }
        })
        .catch(function (err) { say('Sorry, that did not go through' + (err && err.message && cv ? ': ' + err.message : '') + '. Please email taxation@rbshah.co.in.'); })
        .then(function () { if (btn) btn.disabled = false; if (window.hcaptcha) try { window.hcaptcha.reset(); } catch (x) {} });
    });
  });

  // Light/dark switch in the header of every group page (not the CA firm page). The choice is kept in
  // localStorage ("rb-theme"); an inline script in each page's <head> applies it before first paint.
  var hdrWrap = d.querySelector('.hdr .wrap');
  if (hdrWrap && !/chartered-accountants/.test(location.pathname)) {
    var thm = d.createElement('button');
    thm.type = 'button'; thm.className = 'thm';
    var dark = function () {
      var t = d.documentElement.getAttribute('data-theme');
      return t ? t === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    };
    var label = function () { thm.setAttribute('aria-label', dark() ? 'Switch to light mode' : 'Switch to dark mode'); };
    thm.innerHTML = '<svg class="s" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="m" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
    thm.addEventListener('click', function () {
      var t = dark() ? 'light' : 'dark';
      d.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('rb-theme', t); } catch (e) {}
      label();
    });
    label();
    var navBtn = hdrWrap.querySelector('.navtgl');
    if (navBtn) hdrWrap.insertBefore(thm, navBtn); else hdrWrap.appendChild(thm);
  }

  // WhatsApp click-to-chat on every group page. Never on the CA firm page (ICAI); a page can opt out with data-nowa.
  // Setting data-wa here also tells the help chat (chat.js, loaded later) to sit above the button.
  if (/chartered-accountants/.test(location.pathname) || d.body.hasAttribute('data-nowa')) d.body.removeAttribute('data-wa');
  else d.body.setAttribute('data-wa', '');
  if (d.body.hasAttribute('data-wa') && C.whatsapp) {
    var a = d.createElement('a');
    a.className = 'wa'; a.rel = 'noopener'; a.target = '_blank';
    a.href = 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent(C.whatsappText || '');
    a.setAttribute('aria-label', 'Chat on WhatsApp');
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg><span>WhatsApp</span>';
    d.body.appendChild(a);
  }

  // Book a call: embed the online booking page when one is set in config.js, else keep the request-a-call form.
  // Calendly uses its official widget (inline calendar, and a pop-up for [data-book] buttons); other links use an iframe.
  var burl = C.bookingUrl, isCal = /calendly\.com/.test(burl || '');
  var withType = function (u, t) { return t && isCal ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'a1=' + encodeURIComponent(t) : u; };
  if (burl && isCal && d.querySelector('[data-booking],[data-book]')) {
    var cl = d.createElement('link'); cl.rel = 'stylesheet'; cl.href = 'https://assets.calendly.com/assets/external/widget.css'; d.head.appendChild(cl);
    var cs = d.createElement('script'); cs.src = 'https://assets.calendly.com/assets/external/widget.js'; cs.async = true; d.head.appendChild(cs);
  }
  Array.prototype.forEach.call(d.querySelectorAll('[data-booking]'), function (box) {
    var live = box.querySelector('.book__live'), alt = box.querySelector('form');
    if (!burl || !live) return;
    if (isCal) {
      var w = d.createElement('div'); w.className = 'calendly-inline-widget';
      w.setAttribute('data-url', burl + (burl.indexOf('?') < 0 ? '?' : '&') + 'hide_gdpr_banner=1');
      w.style.cssText = 'min-width:280px;height:700px';
      live.appendChild(w);
    } else {
      var fr = d.createElement('iframe'); fr.src = burl; fr.title = 'Book a call'; fr.loading = 'lazy'; live.appendChild(fr);
    }
    var p = d.createElement('p'); p.className = 'book__alt';
    p.innerHTML = 'Calendar not showing? <a class="btn btn--ink" target="_blank" rel="noopener" href="' + burl.replace(/"/g, '') + '">Open the booking calendar</a>';
    live.appendChild(p); live.hidden = false;
    if (alt) alt.style.display = 'none';
  });
  // Buttons that book a particular kind of meeting: Calendly pop-up when it has loaded, else the booking page in a new tab.
  Array.prototype.forEach.call(d.querySelectorAll('[data-book]'), function (a) {
    if (!burl) return;
    var u = withType(burl, a.getAttribute('data-book'));
    a.href = u; a.target = '_blank'; a.rel = 'noopener';
    a.addEventListener('click', function (e) {
      if (window.Calendly && window.Calendly.initPopupWidget) { e.preventDefault(); window.Calendly.initPopupWidget({ url: u }); }
    });
  });

  // Google Business Profile links appear once the profile URL is set.
  Array.prototype.forEach.call(d.querySelectorAll('[data-gbp]'), function (el) {
    if (C.googleProfile) { el.href = C.googleProfile; el.hidden = false; }
  });

  // Verticals menu in the header: opens on hover (CSS); the button also toggles it for touch and keyboard.
  Array.prototype.forEach.call(d.querySelectorAll('.dd'), function (dd) {
    var btn = dd.querySelector('.dd__btn');
    if (!btn) return;
    function set(open) { dd.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function () { set(!dd.classList.contains('is-open')); });
    dd.addEventListener('keydown', function (e) { if (e.key === 'Escape') { set(false); btn.focus(); } });
    d.addEventListener('click', function (e) { if (!dd.contains(e.target)) set(false); });
  });
  // FAQ lists: "Expand all" / "Collapse all" buttons (.faqbar [data-faq]) open or close every answer in the next .faq list(s) on the page.
  Array.prototype.forEach.call(d.querySelectorAll('.faqbar [data-faq]'), function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('data-faq') === 'open', scope = b.closest('[data-faqscope]') || d;
      Array.prototype.forEach.call(scope.querySelectorAll('.faq details'), function (x) { x.open = open; });
    });
  });
  // Help assistant (assets/chat.js): a rule-based FAQ chat on every page except the CA firm page.
  if (!/chartered-accountants/.test(location.pathname) && !d.body.hasAttribute('data-nochat')) {
    var cs = d.createElement('script'), me = d.currentScript && d.currentScript.src;
    cs.src = me ? me.replace(/site\.js(\?.*)?$/, 'chat.js') : '/assets/chat.js'; cs.defer = true; d.body.appendChild(cs);
  }
})();
