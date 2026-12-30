/* Gujarat benefit finder: the full one on /start-business-in-gujarat (#gjf) and the short one on the
   home page (#gujarat). The list comes from the page itself (#gj-data), written from one source file,
   so both pages and the tables always agree. */
(function () {
  'use strict';
  var d = document, src = d.getElementById('gj-data'); if (!src) return;
  var data = JSON.parse(src.textContent), $ = function (id) { return d.getElementById(id); };
  var rank = { open: 0, soon: 0, wait: 2, closed: 3, ended: 3 };
  var label = { open: 'Open', soon: 'Ending soon', wait: 'Not in force yet', closed: 'Closed', ended: 'Term ended' };
  var today = new Date(Date.now() + 198e5).toISOString().slice(0, 10); // date in India
  data.forEach(function (s) { if (s.end && s.end < today) s.st = 'ended'; });
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function find(sec, size, spl) {
    return data.filter(function (s) {
      return s.sec.indexOf(sec) >= 0 && size >= s.min && size <= s.max && (!s.own || spl);
    }).map(function (s, i) { return { s: s, k: rank[s.st] * 1000 + s.sec.length * 10 + i / 100 }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (h) { return h.s; });
  }
  function live(hits) { return hits.filter(function (s) { return rank[s.st] === 0; }); }
  function count(n) { return n ? n + (n === 1 ? ' scheme' : ' schemes') + ' to check first' : 'No open scheme in our list fits these answers. Ask us, because grants and loans change often.'; }

  // Full finder
  function full() {
    var out = $('gj-out'), hits = find($('gj-sec').value, +$('gj-size').value, $('gj-own').value === 'spl');
    out.textContent = '';
    $('gj-n').textContent = count(live(hits).length);
    hits.forEach(function (s) {
      var li = el('li', 'gj-i gj-' + (s.st === 'ended' ? 'closed' : s.st)), top = el('div', 'gj-t');
      top.appendChild(el('b', '', s.n)); top.appendChild(el('span', 'gj-st', label[s.st])); li.appendChild(top);
      li.appendChild(el('p', '', s.b)); li.appendChild(el('small', '', s.who + '. ' + s.p + '.'));
      var row = el('p', 'gj-l'), a = el('a', '', s.l === 'contact' ? 'Ask us about it' : 'Read the guide'); a.href = s.l; row.appendChild(a);
      if (s.c && s.c !== 'emi-calculator') { var c = el('a', '', 'Calculate'); c.href = s.c; row.appendChild(c); }
      li.appendChild(row); out.appendChild(li);
    });
  }
  if ($('gjf')) {
    // Answers carried over from the home page: ?sec=textile&size=900
    var q = new URLSearchParams(location.search);
    ['sec', 'size'].forEach(function (k) {
      var f = $('gj-' + k), v = q.get(k);
      if (v && Array.prototype.some.call(f.options, function (o) { return o.value === v; })) f.value = v;
    });
    ['gj-sec', 'gj-size', 'gj-own'].forEach(function (id) { $(id).addEventListener('change', full); });
    full();
  }

  // Short finder on the home page, with the map
  var home = $('gujarat'); if (!home) return;
  var sec = $('gh-sec'), size = $('gh-size'), pins = home.querySelectorAll('.gh-pin');
  function short() {
    var hits = live(find(sec.value, +size.value, false)), out = $('gh-out');
    out.textContent = '';
    $('gh-n').textContent = count(hits.length);
    hits.slice(0, 3).forEach(function (s) {
      var li = el('li'), a = el('a', '', s.n); a.href = s.l; li.appendChild(a);
      if (s.st === 'soon') li.appendChild(el('span', 'gh-soon', label.soon));
      li.appendChild(el('small', '', s.who)); out.appendChild(li);
    });
    $('gh-go').href = 'start-business-in-gujarat?sec=' + sec.value + '&size=' + size.value + '#finder';
    Array.prototype.forEach.call(pins, function (p) { p.setAttribute('aria-pressed', p.getAttribute('data-sec') === sec.value ? 'true' : 'false'); });
  }
  Array.prototype.forEach.call(pins, function (p) { p.addEventListener('click', function () { sec.value = p.getAttribute('data-sec'); short(); }); });
  sec.addEventListener('change', short); size.addEventListener('change', short);
  short();
})();
