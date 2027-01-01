/* RBGPT, the site's help assistant, with a 3D character (assets/rbgpt-character.js, built from apps/rbgpt).
   Typed questions go to /api/chat/ask (worker/chat.js), where an AI model answers from the site's own content. If that is
   unavailable, and for the questions offered as buttons, the ready answers in tools/rbgpt-answers.json are used; edit them there.
   Chats are saved (/api/chat/log) and emailed to the office each morning. Loaded by site.js on every page except the CA firm page. */
(function () {
  'use strict';
  var d = document, w = window, C = w.RBS || {};
  if (d.getElementById('rbc')) return;

  var me = d.currentScript && d.currentScript.src;
  var base = me ? me.replace(/chat\.js(\?.*)?$/, '') : '/assets/';
  var still = base + 'brand/rbgpt-person.webp', stillFace = base + 'brand/rbgpt-person-face.webp';
  var css = d.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'chat.css'; d.head.appendChild(css);

  // Practice names must match the options of the "Practice" list on /contact.
  var P = { tax: 'Not sure', legal: 'Legal and tax litigation', cons: 'Consulting (R B Shah Consultancy LLP)',
    mgmt: 'Management consulting', us: 'US tax and compliance', apps: 'Platforms: XpensR, TaxTalk or TaskHub',
    jobs: 'Careers', none: 'Not sure' };

  // Ready answers: id, topic (t), question (q), keywords (k), answer (a, HTML), read-more link, contact practice (p).
  var FAQ = [], faqWait = null;
  function withFaq(fn) {
    faqWait = faqWait || fetch(base + 'tools/rbgpt-answers.json').then(function (r) { return r.json(); })
      .then(function (j) { FAQ = j; }).catch(function () { faqWait = null; });
    return faqWait ? faqWait.then(fn) : fn();
  }

  var TOPICS = [['it', 'Income tax'], ['gst', 'GST'], ['nri', 'NRI and foreign income'], ['us', 'US tax'],
    ['biz', 'Business, funding and subsidies'], ['more', 'Software, fees, office, careers']];

  // ---------- UI ----------
  var KEY = 'rbs-chat', st = {};
  try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
  st.log = st.log || [];
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ log: st.log.slice(-40), open: st.open, sid: st.sid })); } catch (e) {} }

  if (!st.sid) st.sid = w.crypto && crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 14) + 'x0000000';

  // Keep a reply that was given here in the browser (kind: ready, unsure or form).
  function keep(you, bot, kind) {
    try {
      fetch('/api/chat/log', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid: st.sid, page: location.pathname, you: you, bot: String(bot || '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), kind: kind }) }).catch(function () {});
    } catch (e) {}
  }

  var wa = d.body.hasAttribute('data-wa') && C.whatsapp;
  var root = d.createElement('div'); root.id = 'rbc';
  if (wa) root.className = 'rbc--wa';
  root.innerHTML =
    '<div class="rbc-hi" hidden><button type="button" class="rbc-hi__x" aria-label="Dismiss">&times;</button>' +
      '<b>Hello, I\'m RBGPT.</b> Any issue? Let RBGPT handle it. Ask me in your own words, in English, हिन्दी or ગુજરાતી.</div>' +
    '<button class="rbc-fab" type="button" aria-expanded="false" aria-controls="rbc-box" aria-label="Chat with RBGPT">' +
      '<span class="rbc-bot"><img src="' + still + '" alt="" width="92" height="84"></span><span class="rbc-tag"><b>Ask RBGPT</b></span></button>' +
    '<section class="rbc-box" id="rbc-box" role="dialog" aria-label="RBGPT" hidden>' +
      '<header class="rbc-hd"><span class="rbc-face"><img src="' + stillFace + '" alt="" width="84" height="76"></span>' +
        '<div><b>RBGPT</b><small>RB Shah Group &middot; Rajkot &middot; Since 1990</small></div>' +
        '<button type="button" class="rbc-x" aria-label="Close RBGPT">&times;</button></header>' +
      '<div class="rbc-log" role="log" aria-live="polite"></div>' +
      '<form class="rbc-in" autocomplete="off"><label class="rbc-sr" for="rbc-q">Type your question</label>' +
        '<input id="rbc-q" type="text" maxlength="400" placeholder="Ask in your own words">' +
        '<button type="submit" aria-label="Send">&#10148;</button></form>' +
      '<p class="rbc-ft">RBGPT uses AI and can make mistakes. General information, not advice. Chats are saved and read by our team, so please leave out PAN, Aadhaar, bank details and passwords. <a href="/policies#rbgpt">How we use chats</a></p>' +
    '</section>';
  d.body.appendChild(root);
  if (d.querySelector('.bookbar')) d.body.classList.add('rbc-bookbar');

  var fab = root.querySelector('.rbc-fab'), box = root.querySelector('.rbc-box'), log = root.querySelector('.rbc-log'),
    form = root.querySelector('.rbc-in'), inp = root.querySelector('#rbc-q');

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var lastYou = null;
  function add(who, html, keep) {
    var m = d.createElement('div'); m.className = 'rbc-m rbc-m--' + who; m.innerHTML = html;
    log.appendChild(m);
    // Keep the start of a reply in view: scroll to the question that led to it, not to the very bottom.
    if (who === 'you') lastYou = m;
    log.scrollTop = lastYou && who === 'bot' ? lastYou.offsetTop - 8 : log.scrollHeight;
    if (keep !== false) { st.log.push([who, html]); save(); }
    return m;
  }

  // ---------- The 3D character ----------
  // A still picture shows first. The moving 3D character replaces it once the page has settled, unless the visitor prefers
  // less motion, is saving data, or the browser can't draw it.
  var bot = null, canvas = null, botSlot = root.querySelector('.rbc-bot'), faceSlot = root.querySelector('.rbc-face');
  function mood(m, secs) { if (bot) bot.mood(m, secs); }
  function place() {
    if (!bot) return;
    var slot = box.hidden ? botSlot : faceSlot;
    if (canvas.parentNode !== slot) slot.appendChild(canvas);
    bot.view(box.hidden ? 'badge' : 'bust');
  }
  function loadBot() {
    var still = w.matchMedia && w.matchMedia('(prefers-reduced-motion:reduce)').matches, net = navigator.connection || {};
    if (still || net.saveData || /2g/.test(net.effectiveType || '')) return;
    import(base + 'rbgpt-character.js').then(function (m) {
      canvas = d.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
      (box.hidden ? botSlot : faceSlot).appendChild(canvas);
      return m.mount(canvas, { onlost: function () { root.classList.remove('has-bot'); bot = null; if (canvas.parentNode) canvas.parentNode.removeChild(canvas); } });
    }).then(function (b) {
      bot = b; root.classList.add('has-bot'); place(); mood('wave');
    }).catch(function () { if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas); bot = null; });
  }
  function soon() { (w.requestIdleCallback || function (f) { setTimeout(f, 800); })(loadBot, { timeout: 4000 }); }
  if (d.readyState === 'complete') soon(); else w.addEventListener('load', soon);

  function chips(list) { // list of [label, action]
    return '<div class="rbc-chips">' + list.map(function (c) {
      return '<button type="button" class="rbc-chip" data-a="' + esc(c[1]) + '">' + esc(c[0]) + '</button>';
    }).join('') + '</div>';
  }

  // Booking: the site's booking page if it exists, else the online calendar link, else the contact form.
  var bookHref = C.bookingUrl || '/contact#ct-name', bookExt = !!C.bookingUrl;
  if (w.fetch) fetch('/book-a-meeting', { method: 'HEAD' }).then(function (r) {
    if (r.ok && !r.redirected) { bookHref = '/book-a-meeting'; bookExt = false; relink(); }
  }).catch(function () {});
  function relink() {
    Array.prototype.forEach.call(root.querySelectorAll('a.rbc-book'), function (a) {
      a.href = bookHref; if (bookExt) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); }
    });
  }

  function contactHref(f, q) {
    return '/contact?about=' + encodeURIComponent(P[f ? f.p : 'none']) + '&q=' + encodeURIComponent(q || (f && f.q ? f.q : '')) + '#ct-name';
  }

  function waText(t) { return C.visit ? C.visit.waText(t) : t; } // adds the page and source lines (site.js)

  function ctas(f, q) {
    var h = '<div class="rbc-cta">';
    if (!(f && f.nobook)) h += '<a class="rbc-btn rbc-btn--go rbc-book" href="' + esc(bookHref) + '"' + (bookExt ? ' target="_blank" rel="noopener"' : '') + '>Book an appointment</a>';
    h += '<a class="rbc-btn" href="' + esc(contactHref(f, q)) + '">Send us a message</a>';
    if (wa) h += '<a class="rbc-btn" target="_blank" rel="noopener" href="https://wa.me/' + esc(C.whatsapp) + '?text=' +
      encodeURIComponent(waText('Hello, I have a question' + (f && f.q ? ': ' + f.q : (q ? ': ' + q : '.')))) + '">WhatsApp</a>';
    return h + '</div>';
  }

  function menu(intro) {
    add('bot', (intro || 'What would you like to know about?') + chips(TOPICS.map(function (t) { return [t[1], 't:' + t[0]]; }).concat([['Ask our team my own question', 'ask']])));
  }

  // A topic lists its questions eight at a time.
  function topic(id, page) {
    page = page || 0;
    var name = TOPICS.filter(function (t) { return t[0] === id; })[0];
    var qs = FAQ.filter(function (f) { return f.t === id; }), n = 8, part = qs.slice(page * n, page * n + n);
    var extra = (page * n + n < qs.length) ? [['More ' + (name ? name[1].split(',')[0].toLowerCase() : '') + ' questions', 't:' + id + ':' + (page + 1)]] : [];
    add('bot', (page ? 'More questions:' : 'Common questions on ' + esc(name ? name[1].toLowerCase() : 'this') + ':') +
      chips(part.map(function (f) { return [f.q, 'f:' + f.id]; }).concat(extra, [['Ask our team my own question', 'ask'], ['Back to topics', 'menu']])));
  }

  function answer(f) {
    var rel = FAQ.filter(function (x) { return x.t === f.t && x.id !== f.id; }).slice(0, 3);
    add('bot', '<p>' + f.a + '</p>' +
      (f.more ? '<p class="rbc-more"><a href="' + esc(f.more[1]) + '">' + f.more[0] + ' &rarr;</a></p>' : '') +
      '<p class="rbc-next">' + (f.nobook ? 'Need more?' : 'Every case is different. For advice on yours, talk to our team:') + '</p>' +
      ctas(f) + chips(rel.map(function (x) { return [x.q, 'f:' + x.id]; }).concat([['Ask our team my own question', 'ask'], ['Other topics', 'menu']])));
  }

  function other(q) {
    add('bot', '<p>I don\'t have a ready answer for that' + (q ? '' : ' here') + '. Send it to our team below and we will reply by email or phone, or book a time to talk.</p>');
    askForm(q);
  }

  // Visitor's own question: a short form inside the chat, sent to the office inbox by Web3Forms.
  var lastQ = '';
  function askForm(q) {
    q = q || lastQ || '';
    var id = 'rbc-f' + Date.now();
    add('bot', '<form class="rbc-ask" novalidate>' +
      '<p><b>Ask our team</b></p>' +
      '<label for="' + id + 'n">Your name</label><input id="' + id + 'n" name="name" required maxlength="80" autocomplete="name">' +
      '<label for="' + id + 'e">Email</label><input id="' + id + 'e" name="email" type="email" required maxlength="120" autocomplete="email">' +
      '<label for="' + id + 'p">Phone or WhatsApp (optional)</label><input id="' + id + 'p" name="phone" type="tel" maxlength="20" autocomplete="tel">' +
      '<label for="' + id + 'q">Your question</label><textarea id="' + id + 'q" name="question" required maxlength="1500" rows="4">' + esc(q) + '</textarea>' +
      '<div class="rbc-chk"><input id="' + id + 'k" type="checkbox" required><label for="' + id + 'k">I agree to RB Shah Group storing these details to reply to me.</label></div>' +
      '<div class="rbc-cap"></div>' +
      '<button type="submit" class="rbc-btn rbc-btn--go">Send my question</button><p class="rbc-fm" role="status"></p></form>' +
      ctas(null, q).replace(/<a class="rbc-btn" href="\/contact[^>]*>Send us a message<\/a>/, ''), false);
    var f = log.lastChild.querySelector('form');
    if (C.web3formsKey && C.hcaptcha) captcha(f.querySelector('.rbc-cap'));
    var first = f.querySelector(q ? 'input' : 'textarea'); if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
  }

  var HC_KEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2'; // Web3Forms' public hCaptcha site key
  function captcha(el) {
    function go() { try { el.setAttribute('data-wid', w.hcaptcha.render(el, { sitekey: HC_KEY, size: 'compact' })); } catch (e) {} }
    if (w.hcaptcha && w.hcaptcha.render) return go();
    w.rbcHc = go;
    if (!d.getElementById('rbc-hc')) {
      var sc = d.createElement('script'); sc.id = 'rbc-hc'; sc.async = true; sc.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=rbcHc';
      d.head.appendChild(sc);
    }
  }

  function sendAsk(f) {
    var m = f.querySelector('.rbc-fm'), btn = f.querySelector('button[type=submit]');
    function say(t) { m.textContent = t; }
    var bad = Array.prototype.filter.call(f.querySelectorAll('[required]'), function (x) { return x.type === 'checkbox' ? !x.checked : !x.value.trim() || (x.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.value)); });
    if (bad.length) { say(bad[0].type === 'checkbox' ? 'Please tick the box so we can reply.' : 'Please fill in your name, a valid email and your question.'); bad[0].focus(); return; }
    if (!C.web3formsKey) { say('This form is not connected yet. Please email taxation@rbshah.co.in.'); return; }
    var fd = new FormData();
    fd.append('access_key', C.web3formsKey);
    fd.append('subject', 'Chat question from ' + f.elements['name'].value.trim() + ' – rbshah.co.in');
    fd.append('from_name', 'rbshah.co.in help chat');
    fd.append('name', f.elements['name'].value.trim()); fd.append('email', f.elements['email'].value.trim());
    fd.append('phone', f.elements['phone'].value.trim()); fd.append('message', f.elements['question'].value.trim());
    if (C.visit) C.visit.addTo(fd); else fd.append('page', location.pathname);
    fd.append('chat_so_far', st.log.filter(function (x) { return x[0] === 'you'; }).map(function (x) { return x[1].replace(/<[^>]+>/g, ''); }).slice(-8).join(' | '));
    fd.append('botcheck', '');
    if (C.hcaptcha && w.hcaptcha) {
      var cap = f.querySelector('.rbc-cap'), wid = cap && cap.getAttribute('data-wid'), tok = '';
      try { tok = w.hcaptcha.getResponse(wid || undefined); } catch (e) {}
      if (!tok) { say('Please tick the "I am human" box.'); return; }
      fd.append('h-captcha-response', tok);
    }
    btn.disabled = true; say('Sending…');
    fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.success) {
        if (C.enquiry) try { C.enquiry(fd); } catch (e) {} // admin panel's enquiry list (site.js)
        var q = f.elements['question'].value.trim();
        keep(q, 'Sent to the team with the question form by ' + f.elements['name'].value.trim() + '. The details are in the separate form email.', 'form'); mood('nod');
        f.parentNode.removeChild(f);
        add('you', esc(q));
        add('bot', '<p>Thank you. Your question has reached our team, and we will reply by email' + (fd.get('phone') ? ' or phone' : '') + '.</p>' + chips([['Back to topics', 'menu']]));
      } else { say('Sorry, that did not go through' + (j && j.message ? ': ' + j.message : '') + '. Please email taxation@rbshah.co.in.'); btn.disabled = false; }
    }).catch(function () { say('Sorry, that did not go through. Please email taxation@rbshah.co.in.'); btn.disabled = false; });
  }

  // Free text: score each answer by keyword and question-word overlap.
  var STOP = ' a an the i my me we our you your is are am do does did to of in on for and or it its be can how what when where which who why with at by from this that there have has need about tell please want get should will would tax taxes taxed income ';
  function words(s) { return s.toLowerCase().replace(/[^a-z0-9.₹ ]+/g, ' ').split(/\s+/).filter(function (x) { return x && STOP.indexOf(' ' + x + ' ') < 0; }); }
  function search(q) {
    var ws = words(q);
    return FAQ.map(function (f) {
      var kw = ' ' + f.k + ' ', qq = ' ' + words(f.q).join(' ') + ' ', s = 0, hit = 0;
      ws.forEach(function (x) {
        var h = 0;
        if (kw.indexOf(' ' + x + ' ') >= 0) h = 3;
        else if (x.length > 3 && kw.indexOf(' ' + x.slice(0, -1)) >= 0) h = 2; // plurals and close forms
        if (qq.indexOf(' ' + x + ' ') >= 0) h += 1;
        if (h) hit++;
        s += h;
      });
      return [s, f, ws.length ? hit / ws.length : 0];
    }).filter(function (r) { return r[0] >= 3; }).sort(function (a, b) { return b[0] - a[0]; });
  }

  // A typed question: the AI answer, or the ready answers when that is not available.
  var busy = false;
  function ask(q) {
    q = q.trim(); if (!q || busy) return;
    add('you', esc(q)); lastQ = q;
    if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/i.test(q) && q.split(/\s+/).length < 4) { mood('wave'); menu('Hello. Pick a topic, or type your question.'); return; }
    busy = true; mood('think');
    var wait = add('bot', '<span class="rbc-dots" role="status" aria-label="RBGPT is thinking"><i></i><i></i><i></i></span>', false);
    var stop = w.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (stop) stop.abort(); }, 25000);
    fetch('/api/chat/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop ? stop.signal : undefined,
      body: JSON.stringify({ sid: st.sid, page: location.pathname, q: q }) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (r) {
        clearTimeout(timer);
        return withFaq(function () {
          log.removeChild(wait); busy = false;
          if (r && r.answer) smart(r, q); else ready(q);
        });
      });
  }

  function smart(r, q) {
    var f = { p: P[r.practice] ? r.practice : 'none', nobook: r.nobook };
    var safe = r.link && /^\/[a-z0-9]/i.test(r.link.u);
    add('bot', format(r.answer) +
      (safe ? '<p class="rbc-more"><a href="' + esc(r.link.u) + '">' + esc(r.link.t) + ' &rarr;</a></p>' : '') +
      (r.team ? ctas(f, q) : '') + chips([['Ask our team my own question', 'ask'], ['Other topics', 'menu']])).classList.add('rbc-new');
    mood('talk', Math.min(7, 1.5 + r.answer.length / 90));
  }

  // The model's plain text: paragraphs, "- " bullets and **bold** only.
  function format(t) {
    var h = '', list = false;
    esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n+/).forEach(function (l) {
      var b = /^\s*[-*•]\s+/.test(l); l = l.replace(/^\s*[-*•]\s+/, '').trim(); if (!l) return;
      if (b !== list) { h += b ? '<ul>' : '</ul>'; list = b; }
      h += b ? '<li>' + l + '</li>' : '<p>' + l + '</p>';
    });
    return h + (list ? '</ul>' : '');
  }

  function ready(q) {
    mood('talk', 3);
    if (/\b(book|appointment|meeting|call me|callback|speak|talk to|human|person|someone)\b/i.test(q)) {
      add('bot', '<p>Happy to put you in touch with the team.</p>' + ctas(null, q)); keep(q, 'Offered to put the visitor in touch with the team.', 'unsure'); return;
    }
    var r = search(q);
    if (!r.length) { other(q); keep(q, 'No ready answer. Offered the question form.', 'unsure'); return; }
    // A weak match (most of the words unexplained): offer the nearest answers and the team, not a confident answer.
    if (r[0][2] < 0.5 && words(q).length >= 3) {
      add('bot', '<p>I\'m not sure I have the right answer for that. Is it one of these? If not, send your question to our team.</p>' +
        chips(r.slice(0, 3).map(function (x) { return [x[1].q, 'f:' + x[1].id]; }).concat([['Ask our team my own question', 'ask']])));
      keep(q, 'Not sure. Offered: ' + r.slice(0, 3).map(function (x) { return x[1].q; }).join(' / '), 'unsure');
      return;
    }
    answer(r[0][1]); keep(q, r[0][1].a, 'ready');
    var also = r.slice(1, 3).filter(function (x) { return x[0] >= r[0][0] - 2; });
    if (also.length) add('bot', 'Related:' + chips(also.map(function (x) { return [x[1].q, 'f:' + x[1].id]; })));
  }

  function act(a, label) {
    if (busy) return;
    if (label) add('you', esc(label));
    if (a === 'menu') return menu();
    if (a === 'other') return other('');
    if (a === 'ask') return askForm('');
    if (a.indexOf('t:') === 0) { var tp = a.slice(2).split(':'); withFaq(function () { topic(tp[0], +tp[1] || 0); }); return; }
    if (a.indexOf('f:') === 0) {
      withFaq(function () {
        var f = FAQ.filter(function (x) { return x.id === a.slice(2); })[0];
        if (f) { answer(f); keep(f.q, f.a, 'ready'); mood('talk', 3); }
      });
    }
  }

  function open(on) {
    st.open = on; save();
    box.hidden = !on; fab.setAttribute('aria-expanded', on ? 'true' : 'false'); root.classList.toggle('is-open', on); place(); if (on) { withFaq(function () {}); mood('wave'); }
    if (on) {
      if (!log.childNodes.length) {
        if (st.log.length) { st.log.forEach(function (m) { add(m[0], m[1], false); }); lastYou = null; }
        else menu('Hello, I\'m <b>RBGPT</b> from RB Shah Group. Any issue? Let RBGPT handle it. Ask me anything on tax, GST, NRI and US filings, funding or subsidies in your own words, in English, Hindi or Gujarati, or pick a topic.');
      }
      if (!lastYou) log.scrollTop = log.scrollHeight;
      if (w.matchMedia && !w.matchMedia('(max-width:600px)').matches) inp.focus(); else box.focus();
    } else fab.focus();
  }

  // A one-time hello from RBGPT, a few seconds after the first page of a visit.
  var hi = root.querySelector('.rbc-hi');
  function hideHi() { hi.hidden = true; try { sessionStorage.setItem('rbs-chat-hi', '1'); } catch (e) {} }
  var seen = false; try { seen = !!sessionStorage.getItem('rbs-chat-hi'); } catch (e) {}
  if (!seen && !st.log.length && !st.open) setTimeout(function () { if (box.hidden) { hi.hidden = false; mood('wave'); setTimeout(hideHi, 12000); } }, 4000);
  hi.addEventListener('click', function (e) { hideHi(); if (!(e.target.classList && e.target.classList.contains('rbc-hi__x'))) open(true); });

  box.tabIndex = -1;
  fab.addEventListener('click', function () { hideHi(); open(box.hidden); });
  root.querySelector('.rbc-x').addEventListener('click', function () { open(false); });
  box.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
  form.addEventListener('submit', function (e) { e.preventDefault(); if (busy) return; var q = inp.value; inp.value = ''; ask(q); });
  inp.addEventListener('input', function () { if (!busy) mood('listen', 2.5); });
  log.addEventListener('submit', function (e) {
    if (e.target.classList && e.target.classList.contains('rbc-ask')) { e.preventDefault(); sendAsk(e.target); }
  });
  log.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.rbc-chip');
    if (b) act(b.getAttribute('data-a'), b.textContent);
  });
  if (st.open && !(w.matchMedia && w.matchMedia('(max-width:600px)').matches)) open(true);

  // On /contact, fill the form from a chat hand-over (?about=...&q=...).
  var ps = new URLSearchParams(location.search), sel = d.getElementById('ct-area'), msg = d.getElementById('ct-msg');
  if (ps.get('about') && sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.text === ps.get('about')) sel.value = o.value || o.text; });
  if (ps.get('q') && msg && !msg.value) msg.value = 'My question: ' + ps.get('q').slice(0, 300) + '\n\n';
})();
