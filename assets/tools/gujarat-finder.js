/* Benefit finder on /start-business-in-gujarat. The list comes from the page itself (#gj-data),
   written by the same script that writes the tables, so the two always agree. */
(function () {
  'use strict';
  var d = document, box = d.getElementById('gjf'); if (!box) return;
  var data = JSON.parse(d.getElementById('gj-data').textContent), $ = function (id) { return d.getElementById(id); };
  var rank = { open: 0, soon: 0, wait: 2, closed: 3 }, label = { open: 'Open', soon: 'Ending soon', wait: 'Not in force yet', closed: 'Closed' };
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function draw() {
    var sec = $('gj-sec').value, size = +$('gj-size').value, spl = $('gj-own').value === 'spl', out = $('gj-out');
    var hits = data.filter(function (s) {
      return s.sec.indexOf(sec) >= 0 && size >= s.min && size <= s.max && (!s.own || spl);
    }).map(function (s, i) { return { s: s, k: rank[s.st] * 1000 + s.sec.length * 10 + i / 100 }; }).sort(function (a, b) { return a.k - b.k; });
    out.textContent = '';
    var live = hits.filter(function (h) { return rank[h.s.st] === 0; }).length;
    $('gj-n').textContent = live ? live + (live === 1 ? ' scheme' : ' schemes') + ' to check first' : 'No open scheme in our list fits these answers. Ask us, because grants and loans change often.';
    hits.forEach(function (h) {
      var s = h.s, li = el('li', 'gj-i gj-' + s.st), top = el('div', 'gj-t');
      top.appendChild(el('b', '', s.n)); top.appendChild(el('span', 'gj-st', label[s.st])); li.appendChild(top);
      li.appendChild(el('p', '', s.b)); li.appendChild(el('small', '', s.who + '. ' + s.p + '.'));
      var row = el('p', 'gj-l'), a = el('a', '', s.l === 'contact' ? 'Ask us about it' : 'Read the guide'); a.href = s.l; row.appendChild(a);
      if (s.c && s.c !== 'emi-calculator') { var c = el('a', '', 'Calculate'); c.href = s.c; row.appendChild(c); }
      li.appendChild(row); out.appendChild(li);
    });
  }
  ['gj-sec', 'gj-size', 'gj-own'].forEach(function (id) { $(id).addEventListener('change', draw); });
  draw();
})();
