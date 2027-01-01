/* Lender calculators: dscr-calculator (#dscr), drawing-power-calculator (#dp), break-even-calculator (#be). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var num = function (id) { return Math.max(0, parseFloat($(id).value) || 0); };
  var grp = function (x) { return Math.round(Math.abs(x)).toLocaleString('en-IN'); };
  var inr = function (x) { return (Math.round(x) < 0 ? '−₹' : '₹') + grp(x); };
  var set = function (id, t) { $(id).textContent = t; };
  function wire(root, calc) {
    Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) { el.addEventListener('input', calc); el.addEventListener('change', calc); });
    calc();
  }

  // Yearly interest and principal on a term loan. The holiday (months with interest only) is part of the tenure.
  function schedule(p, rate, months, hol, mode) {
    var r = rate / 1200, n = months - hol, bal = p, out = [], y = null;
    var emi = n <= 0 ? 0 : r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n;
    for (var m = 1; m <= months; m++) {
      if ((m - 1) % 12 === 0) { y = { i: 0, p: 0 }; out.push(y); }
      var i = bal * r, pr = m <= hol ? 0 : Math.min(bal, mode === 'equal' ? p / n : emi - i);
      if (m === months) pr = bal;
      y.i += i; y.p += pr; bal -= pr;
    }
    return out;
  }
  // DSCR each year = (operating profit - tax) / (interest + principal), which equals
  // (profit after tax + depreciation + interest) / (interest + principal).
  function dscr(v, loan) {
    var rows = schedule(loan, v.rate, v.months, v.hol, v.mode), sumC = 0, sumS = 0, min = Infinity, op = v.op;
    rows.forEach(function (y) {
      y.op = op; y.i += v.oi; y.p += v.op2;
      y.tax = Math.max(0, op - v.dep - y.i) * v.tax / 100;
      y.cash = op - y.tax; y.serv = y.i + y.p; y.x = y.serv > 0 ? y.cash / y.serv : Infinity;
      sumC += y.cash; sumS += y.serv; min = Math.min(min, y.x); op *= 1 + v.g / 100;
    });
    return { rows: rows, avg: sumS > 0 ? sumC / sumS : Infinity, min: min };
  }
  var root = $('dscr');
  if (root) wire(root, function () {
    var months = Math.min(360, Math.round(num('ds-y') * 12));
    var v = { rate: num('ds-r'), months: months, hol: Math.min(Math.round(num('ds-h')), Math.max(0, months - 1)), mode: $('ds-m').value, op: num('ds-op'), dep: num('ds-dep'), tax: Math.min(num('ds-tax'), 100), g: parseFloat($('ds-g').value) || 0, oi: num('ds-oi'), op2: num('ds-opr') };
    var loan = num('ds-p'), t = num('ds-t') || 1.5, x = dscr(v, loan), f = function (n) { return isFinite(n) ? n.toFixed(2) : '–'; };
    set('ds-avg', f(x.avg)); set('ds-min', f(x.min));
    var none = !months || (!loan && !v.oi && !v.op2), lo = 0, hi = 1;
    if (months && v.op > 0 && dscr(v, 0).avg >= t) {
      while (dscr(v, hi).avg >= t && hi < 1e13) hi *= 2;
      for (var k = 0; k < 60; k++) { var mid = (lo + hi) / 2; if (dscr(v, mid).avg >= t) lo = mid; else hi = mid; }
    }
    set('ds-max', inr(Math.floor(lo / 1000) * 1000));
    var weak = x.rows.filter(function (y) { return y.x < 1; }).length;
    set('ds-say', none ? 'Enter a loan amount and a repayment period to see the cover.' :
      weak ? 'In ' + weak + ' year' + (weak > 1 ? 's' : '') + ' the business does not earn enough to pay the loan. A longer term, a smaller loan or more of your own money is needed.' :
      x.avg >= t && x.min >= 1.2 ? 'The average meets your target and no year is thin. Make sure the profit figures can be explained.' :
      x.avg >= t ? 'The average meets your target, but the weakest year is thin. A longer repayment holiday or smaller early instalments may help.' :
      'The average is below your target. Try a longer term, a smaller loan, or a lower existing repayment.');
    $('ds-rows').innerHTML = x.rows.map(function (y, i) { return '<tr><th scope="row">Year ' + (i + 1) + '</th><td>' + inr(y.op) + '</td><td>' + inr(y.tax) + '</td><td>' + inr(y.i) + '</td><td>' + inr(y.p) + '</td><td><b>' + f(y.x) + '</b></td></tr>'; }).join('');
  });

  root = $('dp');
  if (root) wire(root, function () {
    var stock = num('dp-rm') + num('dp-wip') + num('dp-fg'), old = Math.min(num('dp-old'), stock), cr = num('dp-cr');
    var paid = stock - old - cr, ms = Math.min(num('dp-ms'), 100), sv = Math.max(0, paid) * (1 - ms / 100);
    var deb = num('dp-deb'), late = Math.min(num('dp-late'), deb), md = Math.min(num('dp-md'), 100), dv = (deb - late) * (1 - md / 100);
    var dp = sv + dv, lim = num('dp-lim'), used = num('dp-used'), allow = lim ? Math.min(dp, lim) : dp, free = allow - used;
    set('dp-dp', inr(dp)); set('dp-allow', inr(allow)); set('dp-free', inr(free)); set('dp-freel', free < 0 ? 'Overdrawn by' : 'Free to use now');
    if (free < 0) set('dp-free', inr(-free));
    var rows = [['Total stock', stock], ['Less old or slow stock', -old], ['Less unpaid creditors for goods', -cr], ['Paid-for stock', Math.max(0, paid), 1], ['Less margin of ' + ms + '%', -(Math.max(0, paid) - sv)], ['Drawing power from stock', sv, 1],
      ['Total debtors', deb], ['Less debtors past the limit', -late], ['Less margin of ' + md + '%', -(deb - late - dv)], ['Drawing power from debtors', dv, 1], ['Total drawing power', dp, 1]];
    $('dp-rows').innerHTML = rows.map(function (r) { return '<tr' + (r[2] ? ' class="sub"' : '') + '><th scope="row">' + r[0] + '</th><td>' + inr(r[1]) + '</td></tr>'; }).join('');
    var cuts = [['unpaid creditors', Math.min(cr, stock - old) * (1 - ms / 100)], ['old debtors', late * (1 - md / 100)], ['old stock', old * (1 - ms / 100)]].sort(function (a, b) { return b[1] - a[1]; })[0];
    var s = lim && dp < lim ? 'Drawing power is ' + inr(lim - dp) + ' below your sanctioned limit. ' : lim ? 'Drawing power covers your full limit. ' : '';
    if (cuts[1] > 0) s += 'The largest cut comes from ' + cuts[0] + ': about ' + inr(cuts[1]) + ' of drawing power.';
    if (paid < 0) s += ' Creditors are higher than good stock, so stock gives no drawing power. Some banks also reduce the debtor part by the excess.';
    set('dp-say', s);
  });

  root = $('be');
  if (root) wire(root, function () {
    var units = $('be-mode').value === 'u';
    $('be-ubox').hidden = !units; $('be-sbox').hidden = units;
    var fx = num('be-fx'), dep = Math.min(num('be-dep'), fx), loan = num('be-emi'), tgt = num('be-tgt');
    var price = units ? num('be-p') : 100, vc = units ? num('be-v') : Math.min(num('be-vp'), 100), c = price - vc, plan = units ? num('be-n') : num('be-s') / 100;
    var show = function (n) { return units ? grp(Math.ceil(n - 1e-9)) + ' units' : inr(n * price); };
    var ok = c > 0;
    set('be-be', ok ? show(fx / c) : 'Not possible');
    set('be-sales', ok ? (units ? inr(Math.ceil(fx / c - 1e-9) * price) + ' of sales a month' : 'sales a month') : 'Each sale loses money');
    set('be-cash', ok ? show((fx - dep + loan) / c) : '–');
    set('be-goal', ok ? show((fx + tgt) / c) : '–');
    var pr = plan * c - fx;
    set('be-profl', pr < 0 ? 'Monthly loss at planned sales' : 'Monthly profit at planned sales'); set('be-prof', inr(Math.abs(pr)));
    var mos = ok && plan > 0 ? (plan - fx / c) / plan * 100 : NaN;
    set('be-say', !ok ? 'Variable cost is equal to or more than the price, so more sales mean a bigger loss. Fix the price or the cost first.' :
      isNaN(mos) ? 'Enter your planned sales to see the margin of safety.' :
      mos >= 0 ? 'Sales can fall by ' + mos.toFixed(0) + '% from your plan before you start losing money.' : 'Planned sales are below break-even. You need ' + show(fx / c - plan) + ' more each month.');
    $('be-rows').innerHTML = [-10, -5, 0, 5, 10].map(function (k) {
      var np = price * (1 + k / 100), nc = np - vc, q = nc > 0 ? fx / nc : 0;
      return '<tr' + (k ? '' : ' class="sub"') + '><th scope="row">' + (k ? 'Price ' + (k > 0 ? 'up ' : 'down ') + Math.abs(k) + '%' : 'Today’s price') + '</th><td>' + (nc > 0 ? (units ? grp(Math.ceil(q - 1e-9)) + ' units' : inr(q * np)) : 'Not possible') + '</td><td>' + inr(plan * nc - fx) + '</td></tr>';
    }).join('');
  });
})();
