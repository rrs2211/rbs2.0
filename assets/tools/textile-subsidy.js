/* Gujarat textile subsidy calculator. Used by /gujarat-textile-subsidy-calculator.
   Rates: Gujarat Textile Policy 2024 (capital, interest, power, payroll; standard and labour-intensive packages).
   A1 = garments, apparel, made-ups, technical textiles. A2 = weaving, knitting, processing, texturising, twisting, embroidery, MMF spinning.
   All amounts in rupees. */
(function (root) {
  'use strict';
  var L = 1e5, CR = 1e7;
  // [capital rate, capital cap], [interest rate, years, yearly cap as a share of eFCI], by taluka category 1, 2, 3
  var STD = {
    A1: { cap: [[0.35, 100 * CR], [0.30, 100 * CR], [0.20, 50 * CR]], int: [[7, 8, 0.03], [7, 8, 0.025], [5, 6, 0.02]] },
    A2: { cap: [[0.20, 50 * CR], [0.18, 50 * CR], [0.10, 40 * CR]], int: [[7, 7, 0.02], [7, 7, 0.02], [5, 5, 0.02]] }
  };
  var BIG = {
    A1: { cap: [[0.35, 150 * CR], [0.30, 150 * CR], [0.25, 150 * CR]] },
    A2: { cap: [[0.25, 150 * CR], [0.25, 150 * CR], [0.25, 150 * CR]] }
  };
  var ACT = { garment: ['A1', 5000, 4000], tech: ['A1', 3000, 2000], a2: ['A2', 0, 0] };

  function compute(i) {
    var act = ACT[i.act], cls = act[0], c = +i.cat - 1, inv = Math.max(0, i.inv || 0);
    var women = Math.max(0, Math.floor(i.women || 0)), men = Math.max(0, Math.floor(i.men || 0));
    var big = women + men >= 4000 && women >= 1000;
    var cap = (big ? BIG : STD)[cls].cap[c], it = big ? [7, 8, 0.03] : STD[cls].int[c];
    var o = { cls: cls, big: big, capRate: cap[0], capital: Math.min(inv * cap[0], cap[1]), capCapped: inv * cap[0] > cap[1] };
    // Interest: equal yearly principal, interest on the average balance of the year
    var loan = Math.min(Math.max(0, i.loan || 0), inv), n = Math.max(0, Math.min(15, Math.floor(i.years || 0)));
    var rate = Math.min(it[0], Math.max(0, i.rate || 0)), limit = inv * it[2];
    o.interest = 0; o.intRate = it[0]; o.intYears = it[1]; o.intCapped = false;
    for (var y = 0; y < Math.min(n, it[1]); y++) {
      var s = loan * (1 - (y + 0.5) / n) * rate / 100;
      if (s > limit) { s = limit; o.intCapped = true; }
      o.interest += s;
    }
    var p = Math.max(0, i.units || 0) * 12;
    if (big && p > 15 * CR) p = 15 * CR;
    o.power = p * 5;
    o.wageMonth = women * act[1] + men * act[2];
    o.wageYears = o.wageMonth ? (big ? 10 : 5) : 0;
    o.wages = o.wageMonth * 12 * o.wageYears;
    o.total = o.capital + o.interest + o.power + o.wages;
    return o;
  }
  function money(x) {
    if (x >= CR) return '₹' + (x / CR).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' crore';
    if (x >= L) return '₹' + (x / L).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh';
    return '₹' + Math.round(x).toLocaleString('en-IN');
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { compute: compute, money: money }; return; }

  var d = root.document, $ = function (id) { return d.getElementById(id); };
  if (!$('txc')) return;
  var ids = ['act', 'cat', 'inv', 'loan', 'rate', 'years', 'units', 'women', 'men'];
  function calc() {
    var i = {};
    ids.forEach(function (k) { var e = $('tx-' + k); i[k] = e.tagName === 'SELECT' ? e.value : parseFloat(e.value) || 0; });
    i.inv *= L; i.loan *= L;
    var o = compute(i);
    $('tx-total').textContent = money(o.total);
    $('tx-capital').textContent = money(o.capital);
    $('tx-capital-n').textContent = Math.round(o.capRate * 100) + '% of eligible investment' + (o.capCapped ? ', at the policy limit' : '');
    $('tx-interest').textContent = money(o.interest);
    $('tx-interest-n').textContent = o.intRate + '% for up to ' + o.intYears + ' years' + (o.intCapped ? ', held at the yearly limit in some years' : '');
    $('tx-power').textContent = money(o.power);
    $('tx-power-n').textContent = '₹1 a unit for 5 years';
    $('tx-wages').textContent = money(o.wages);
    $('tx-wages-n').textContent = o.wageMonth ? money(o.wageMonth) + ' a month for ' + o.wageYears + ' years' : (o.cls === 'A2' ? 'Not available for Activity 2' : 'Enter your workers');
    $('tx-big').hidden = !o.big;
    $('tx-over').hidden = !(i.loan > i.inv);
  }
  ids.forEach(function (k) { $('tx-' + k).addEventListener('input', calc); $('tx-' + k).addEventListener('change', calc); });
  calc();
})(typeof window !== 'undefined' ? window : this);
