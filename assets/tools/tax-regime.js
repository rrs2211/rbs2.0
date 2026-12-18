/* Old vs new regime calculator (tax-regime-calculator.html, #regime).
   Tax year 2026-27 under the Income-tax Act, 2025. Slabs, rebate and surcharge are the same as
   tax year 2025-26 (Budget 2026 left them unchanged). New regime: section 202 (old 115BAC). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('regime');
  if (!root) return;
  var num = function (id) { var el = $(id); return el ? Math.max(0, parseFloat(el.value) || 0) : 0; };
  var inr = function (x) { return (x < 0 ? '−₹' : '₹') + Math.round(Math.abs(x)).toLocaleString('en-IN'); };
  var r10 = function (x) { return Math.round(x / 10) * 10; };

  var NEW = [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]];
  function oldSlabs(age, res) {
    var e = res ? [250000, 300000, 500000][age] : 250000; // higher exemption for residents aged 60+ only
    return [[e, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]].filter(function (s) { return s[0] >= e; });
  }
  function slabTax(x, b) { var t = 0, lo = 0; b.forEach(function (s) { if (x > lo) t += (Math.min(x, s[0]) - lo) * s[1]; lo = s[0]; }); return t; }

  // Surcharge with marginal relief. New regime is capped at 25%.
  function withSurcharge(inc, base, isNew, f) {
    var steps = isNew ? [[5e6, 0.10], [1e7, 0.15], [2e7, 0.25]] : [[5e6, 0.10], [1e7, 0.15], [2e7, 0.25], [5e7, 0.37]];
    var s = 0, th = 0, prevR = 0;
    steps.forEach(function (st, i) { if (inc > st[0]) { s = st[1]; th = st[0]; prevR = i ? steps[i - 1][1] : 0; } });
    if (!s) return { tax: base, sur: 0 };
    var full = base * (1 + s), capped = f(th) * (1 + prevR) + (inc - th);
    var t = Math.min(full, capped);
    return { tax: t, sur: t - base };
  }

  function compute(isNew, x) {
    var gross = x.sal + x.oth + x.intSav + x.intFd;
    var lines = [], ded = 0;
    var add = function (label, v) { if (v > 0) { lines.push([label, v]); ded += v; } };
    if (x.sal > 0) add('Standard deduction', Math.min(x.sal, isNew ? 75000 : 50000));
    var npsCap = (isNew ? 0.14 : 0.10) * x.basic;
    add('Employer NPS contribution' + (x.nps > npsCap ? ' (capped at ' + (isNew ? 14 : 10) + '% of basic + DA)' : ''), Math.min(x.nps, npsCap));
    if (!isNew) {
      add('Exempt allowances (HRA, LTA)', Math.min(x.exempt, x.sal));
      add('Professional tax', Math.min(x.ptax, 2500));
      add('Home-loan interest, self-occupied (up to ₹2 lakh)', Math.min(x.hl, 200000));
      add('Section 80C and similar (up to ₹1.5 lakh)', Math.min(x.c80, 150000));
      add('Health insurance (80D)', x.d80);
      add('Own NPS, extra (up to ₹50,000)', Math.min(x.nps1b, 50000));
      if (x.age > 0 && x.res) add('Interest deduction for seniors (up to ₹50,000)', Math.min(x.intSav + x.intFd, 50000));
      else add('Savings account interest (up to ₹10,000)', Math.min(x.intSav, 10000));
      add('Other deductions (80E, 80G and others)', x.otherDed);
    }
    var ti = r10(Math.max(0, gross - ded));
    var f = isNew
      ? function (v) { var t = slabTax(v, NEW); if (x.res && v <= 1200000) t = 0; else if (x.res) t = Math.min(t, v - 1200000); return t; }
      : function (v) { var t = slabTax(v, oldSlabs(x.age, x.res)); if (x.res && v <= 500000) t = Math.max(0, t - 12500); return t; };
    var slab = slabTax(ti, isNew ? NEW : oldSlabs(x.age, x.res));
    var afterRebate = f(ti);
    var s = withSurcharge(ti, afterRebate, isNew, f);
    var cess = s.tax * 0.04;
    return { gross: gross, ded: ded, lines: lines, ti: ti, slab: slab, rebate: slab - afterRebate, sur: s.sur, cess: cess, total: r10(s.tax + cess) };
  }

  function read() {
    return {
      age: +$('rg-age').value, res: $('rg-res').value === '1',
      sal: num('rg-sal'), basic: num('rg-basic'), nps: num('rg-nps'), exempt: num('rg-exempt'), ptax: num('rg-ptax'),
      intSav: num('rg-isav'), intFd: num('rg-ifd'), oth: num('rg-oth'),
      hl: num('rg-hl'), c80: num('rg-80c'), d80: num('rg-80d'), nps1b: num('rg-nps1b'), otherDed: num('rg-oded')
    };
  }

  function table(n, o) {
    var row = function (l, a, b, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + l + '</th><td>' + a + '</td><td>' + b + '</td></tr>'; };
    var h = '<table class="ctab"><thead><tr><th scope="col"></th><th scope="col">New regime</th><th scope="col">Old regime</th></tr></thead><tbody>';
    h += row('Gross income', inr(n.gross), inr(o.gross));
    h += row('Deductions and exemptions', inr(n.ded), inr(o.ded));
    h += row('Taxable income', inr(n.ti), inr(o.ti), 'sub');
    h += row('Tax on slabs', inr(n.slab), inr(o.slab));
    h += row('Rebate (incl. marginal relief)', n.rebate ? '−' + inr(n.rebate) : '₹0', o.rebate ? '−' + inr(o.rebate) : '₹0');
    h += row('Surcharge', inr(n.sur), inr(o.sur));
    h += row('Health and education cess (4%)', inr(n.cess), inr(o.cess));
    h += row('Total tax', inr(n.total), inr(o.total), 'tot');
    h += row('Monthly, if spread over 12 months', inr(n.total / 12), inr(o.total / 12));
    h += row('Effective rate on gross income', n.gross ? (n.total / n.gross * 100).toFixed(1) + '%' : '–', o.gross ? (o.total / o.gross * 100).toFixed(1) + '%' : '–');
    return h + '</tbody></table>';
  }

  function calc() {
    var x = read(), n = compute(true, x), o = compute(false, x);
    $('rg-new').textContent = inr(n.total);
    $('rg-old').textContent = inr(o.total);
    var diff = Math.abs(n.total - o.total);
    $('rg-best').textContent = diff < 10 ? 'Same either way' : (n.total < o.total ? 'New regime' : 'Old regime');
    $('rg-save').textContent = diff < 10 ? '₹0' : inr(diff);
    $('rg-newbox').classList.toggle('best', n.total < o.total);
    $('rg-oldbox').classList.toggle('best', o.total < n.total);
    $('rg-table').innerHTML = table(n, o);
    $('rg-oldlist').innerHTML = o.lines.length ? o.lines.map(function (l) { return '<li>' + l[0] + ': ' + inr(l[1]) + '</li>'; }).join('') : '<li>None entered.</li>';

    // Break-even: extra old-regime deductions needed for the old regime to match the new one
    var msg;
    if (o.total <= n.total) {
      msg = 'The old regime already wins by ' + inr(n.total - o.total) + '. Tell your employer before TDS starts, and file your return by the due date: a late return falls back to the new regime.';
    } else {
      var lo = 0, hi = Math.max(1, n.gross);
      var base = x.otherDed;
      for (var i = 0; i < 40; i++) {
        var mid = (lo + hi) / 2; x.otherDed = base + mid;
        if (compute(false, x).total <= n.total) hi = mid; else lo = mid;
      }
      x.otherDed = base;
      msg = hi >= n.gross - 1 ? 'No realistic amount of extra deductions makes the old regime cheaper here.' :
        'The old regime would need about ' + inr(Math.ceil(hi / 1000) * 1000) + ' more in deductions or exemptions to match the new regime.';
    }
    $('rg-be').textContent = msg;
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  calc();
})();
