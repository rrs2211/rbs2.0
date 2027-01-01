/* Shared behaviour: forms via Web3Forms, WhatsApp button, Google profile link. Config lives in config.js. */
(function () {
  'use strict';
  var C = window.RBS || {}, d = document;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    for (var s = '', i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s;
  }

  // Where an enquiry came from: the page being read and how the visitor reached the site. Kept in sessionStorage
  // for this tab only, and used in the WhatsApp text, the form emails, the enquiry list and the visit counts (see the privacy notice in policies.html).
  var visit = (function () {
    var KEY = 'rbs-visit', v = {}, path = location.pathname, q = new URLSearchParams(location.search);
    try { v = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
    var NAMES = [[/(^|\.)mail\.google\.|android\.gm$|outlook\.|mail\.yahoo\./, 'Email'], [/gemini\.google\./, 'Gemini'],
      [/(^|\.)google(\.|$)|googlequicksearchbox/, 'Google'], [/(^|\.)bing(\.|$)/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/(^|\.)yahoo(\.|$)/, 'Yahoo'],
      [/chatgpt|(^|\.)openai\./, 'ChatGPT'], [/perplexity/, 'Perplexity'], [/(^|\.)claude\.ai$/, 'Claude'], [/copilot\./, 'Microsoft Copilot'],
      [/facebook|(^|\.)fb\./, 'Facebook'], [/instagram/, 'Instagram'], [/linkedin|(^|\.)lnkd\.in$/, 'LinkedIn'],
      [/^t\.co$|(^|\.)(twitter|x)\.com$|^twitter$/, 'X (Twitter)'], [/youtube/, 'YouTube'], [/whatsapp|^wa\.me$/, 'WhatsApp']];
    function nice(h) { for (var i = 0; i < NAMES.length; i++) if (NAMES[i][0].test(h)) return NAMES[i][1]; return h; }
    // A campaign tag (?utm_source=) wins over the referring site. Our own sites and the booking page do not count as a source.
    function source() {
      var u = (q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9 ._-]+/g, '').trim().slice(0, 40);
      if (u) return nice(u);
      if (q.get('gclid')) return 'Google ad';
      var m = /^[a-z-]+:\/\/([^\/:?#]+)/i.exec(d.referrer || ''), h = m ? m[1].toLowerCase().replace(/^www\./, '') : '';
      if (!h || h === location.hostname.replace(/^www\./, '') || /(^|\.)(rbshah\.co\.in|xpensr\.in|calendly\.com)$/.test(h)) return '';
      return nice(h);
    }
    // Page name in plain words: the title without the group name, and without a long subtitle.
    function name() {
      if (/^\/((gu|hi)\/?)?(index(\.html)?)?$/.test(path)) return 'Home page';
      var t = d.title.split(' | ')[0].trim(), c = t.indexOf(': ');
      return c >= 16 ? t.slice(0, c) : t;
    }
    var here = { n: name(), u: location.origin + path }, src = source();
    if (src || !v.first) { v.src = src; v.first = here; }
    // Contact and booking pages say nothing about the topic, so they keep the page read before them.
    var plain = /^\/(contact|book-a-meeting|404)(\.html)?$/.test(path) || /^Page not found/.test(d.title);
    if (!plain && !/chartered-accountants/.test(path)) v.last = here;
    v.id = v.id || uuid();
    try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {}
    var topic = plain ? v.last : here;
    function show(p) { return p.n + ' (' + p.u + ')'; }
    return {
      id: v.id, source: v.src || '', path: path, first: v.first.u, topic: topic, name: here.n,
      // Lines added under every WhatsApp message. The visitor sees them and can edit them before sending.
      waText: function (text) {
        if (!text) text = topic && topic.n !== 'Home page' ? 'Hello, I was reading "' + topic.n + '" on rbshah.co.in and would like to know more.' : C.whatsappText || 'Hello';
        return text + '\n\nPage: ' + (topic || here).u + (v.src ? '\nFound you through: ' + v.src : '');
      },
      addTo: function (fd) {
        fd.append('page', show(here));
        if (plain && v.last) fd.append('page_read_before_this', show(v.last));
        fd.append('first_page_opened', show(v.first));
        fd.append('found_us_through', v.src || 'Not known (typed the address, a bookmark, or an app that does not say)');
      }
    };
  })();
  C.visit = visit;

  // Visitor counts for the admin panel (worker/track.js): one record per page view with the time the page was on
  // screen and in use, and one per WhatsApp, call, email or booking click. No cookies, no names. Not counted: browsers that
  // send Global Privacy Control, automated browsers, and any browser that has been signed in to the admin panel.
  var count = (function () {
    var off = navigator.globalPrivacyControl || navigator.webdriver;
    try { off = off || localStorage.getItem('rbs-nocount'); } catch (e) {}
    function send(o) {
      if (off) return;
      o.path = visit.path; o.visit = visit.id;
      var s = JSON.stringify(o);
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/hit', s)) && window.fetch) fetch('/api/hit', { method: 'POST', body: s, keepalive: true }).catch(function () {});
    }
    if (off) return send;
    var id, secs, sent, active = Date.now();
    function view() {
      id = uuid(); secs = sent = 0;
      send({ t: 'view', id: id, title: visit.name, source: visit.source, app: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone });
    }
    function time() { if (id && secs > sent) { sent = secs; send({ t: 'time', id: id, secs: secs }); } }
    // A page opened in a background tab is counted when it is first looked at.
    function shown() { active = Date.now(); if (!id && d.visibilityState === 'visible') view(); }
    shown();
    d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') time(); else shown(); });
    window.addEventListener('pagehide', time);
    window.addEventListener('pageshow', function (e) { if (e.persisted) { id = null; shown(); } });
    ['scroll', 'pointermove', 'pointerdown', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { active = Date.now(); }, { passive: true }); });
    // Two minutes without a scroll, tap or key means nobody is reading.
    setInterval(function () { if (id && d.visibilityState === 'visible' && Date.now() - active < 120000) secs++; }, 1000);
    return send;
  })();
  var meeting = '';
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var u = a.href, k = /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(u) ? 'whatsapp' : /^tel:/.test(u) ? 'call' : /^mailto:/.test(u) ? 'email' :
      a.hasAttribute('data-book') || /^https:\/\/calendly\.com\//.test(u) ? 'booking' : '';
    if (k === 'booking') meeting = a.getAttribute('data-book') || '';
    if (k) count({ t: 'click', kind: k });
  }, true);

  // Copies a form that has just been emailed into the admin panel's enquiry list. Never holds up or fails the form itself.
  // The CV link and the spam-check fields stay out of it.
  C.enquiry = function (fd) {
    try {
      var g = function (k) { var x = fd.get(k); return typeof x === 'string' ? x.trim() : ''; }, more = [], used = {}, service = '';
      var subject = g('subject').split(' \u2013 ')[0];
      ['service', 'practice', 'vertical', 'topic', 'area', 'need', 'interest', 'meeting_type', 'role', 'position', 'guide'].forEach(function (k) {
        if (!service && g(k)) { service = g(k); used[k] = 1; }
      });
      if (!service && subject.indexOf(': ') > 0) service = subject.split(': ').slice(1).join(': ');
      if (!service && visit.topic && visit.topic.n !== 'Home page') service = visit.topic.n;
      fd.forEach(function (x, k) {
        if (typeof x !== 'string' || !x.trim() || used[k] || /^(access_key|subject|_subject|from_name|botcheck|h-captcha-response|g-recaptcha-response|cv.*|name|email|phone|company|organisation|message|page|page_read_before_this|first_page_opened|found_us_through)$/.test(k)) return;
        more.push(k.replace(/[_-]/g, ' ') + ': ' + x.trim());
      });
      var at = function (u) { return u ? u.replace(location.origin, '') : ''; }, plain = /^\/(contact|book-a-meeting)/.test(visit.path);
      fetch('/api/enquiry', { method: 'POST', keepalive: true, body: JSON.stringify({
        subject: subject, service: service, name: g('name'), email: g('email'), phone: g('phone'), company: g('company') || g('organisation'),
        message: [g('message')].concat(more).filter(Boolean).join('\n'), source: visit.source,
        page: plain && visit.topic ? at(visit.topic.u) : visit.path, first_page: at(visit.first)
      }) }).catch(function () {});
    } catch (e) {}
  };
  // A meeting booked in the Calendly calendar on our page. Calendly emails the person's details; it does not tell the page.
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com' || !e.data || e.data.event !== 'calendly.event_scheduled') return;
    count({ t: 'click', kind: 'booked' });
    var fd = new FormData();
    fd.append('subject', 'Meeting booked'); fd.append('name', 'Calendly booking (see the Calendly email)');
    if (meeting) fd.append('meeting_type', meeting);
    C.enquiry(fd);
  });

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
      visit.addTo(fd);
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
            C.enquiry(fd);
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
  // The button is in the page itself, because adding it here made the header jump on phones.
  var thm = d.querySelector('.hdr .thm');
  if (thm) {
    var dark = function () {
      var t = d.documentElement.getAttribute('data-theme');
      return t ? t === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    };
    var label = function () { thm.setAttribute('aria-label', dark() ? 'Switch to light mode' : 'Switch to dark mode'); };
    thm.addEventListener('click', function () {
      var t = dark() ? 'light' : 'dark';
      d.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('rb-theme', t); } catch (e) {}
      label();
    });
    label();
  }

  // Inside the installed One RB Shah app there is no address bar, so give a way back to its home screen (/app/).
  if ((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) {
    var up = d.createElement('a');
    up.className = 'apphome'; up.href = '/app/'; up.textContent = 'App home';
    d.body.appendChild(up);
  }

  // WhatsApp click-to-chat on every group page. Never on the CA firm page (ICAI); a page can opt out with data-nowa.
  // Setting data-wa here also tells the help chat (chat.js, loaded later) to sit above the button.
  if (/chartered-accountants/.test(location.pathname) || d.body.hasAttribute('data-nowa')) d.body.removeAttribute('data-wa');
  else d.body.setAttribute('data-wa', '');
  if (d.body.hasAttribute('data-wa') && C.whatsapp) {
    var a = d.createElement('a');
    a.className = 'wa'; a.rel = 'noopener'; a.target = '_blank';
    a.href = 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent(visit.waText());
    a.setAttribute('aria-label', 'Chat on WhatsApp');
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg><span>WhatsApp</span>';
    d.body.appendChild(a);
  }

  // WhatsApp links written into the pages keep their own wording and get the same page and source lines.
  Array.prototype.forEach.call(d.querySelectorAll('a[href^="https://wa.me/' + C.whatsapp + '"]:not(.wa)'), function (l) {
    var u = new URL(l.href);
    l.href = u.origin + u.pathname + '?text=' + encodeURIComponent(visit.waText(u.searchParams.get('text')));
  });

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
