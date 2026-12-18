/* Capital gains tax calculator (capital-gains-calculator.html, #cgx).
   Tax year 2026-27, Income-tax Act, 2025. Rates in force since 23 July 2024, unchanged by Budget 2026:
   listed equity STCG 20% (s.196, old 111A), LTCG 12.5% over ₹1.25 lakh (s.198, old 112A), other LTCG 12.5%
   (s.197, old 112). Indexation option (20%) for land or buildings bought before 23 July 2024 by resident
   individuals and HUFs. Cost inflation index 2026-27 = 384 (CBDT notification 85/2026). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('cgx');
  if (!root) return;
  var num = function (id) { return Math.max(0, parseFloat($(id).value) || 0); };
  var inr = function (x) { return (x < 0 ? '−₹' : '₹') + Math.round(Math.abs(x)).toLocaleString('en-IN'); };
  var pct = function (r) { return (r * 100).toFixed(1).replace('.0', '') + '%'; };

  var CII = { 2001: 100, 2002: 105, 2003: 109, 2004: 113, 2005: 117, 2006: 122, 2007: 129, 2008: 137, 2009: 148, 2010: 167,
    2011: 184, 2012: 200, 2013: 220, 2014: 240, 2015: 254, 2016: 264, 2017: 272, 2018: 280, 2019: 289, 2020: 301,
    2021: 317, 2022: 331, 2023: 348, 2024: 363, 2025: 376, 2026: 384 };
  var fy = function (dt) { var y = dt.getFullYear(); return dt.getMonth() < 3 ? y - 1 : y; }; // FY start year
  var cii = function (y) { return CII[Math.max(2001, Math.min(2026, y))]; };

  // m: months to be long-term (held MORE than m months). st/lt: rate or 'slab'.
  var A = {
    eq:    { m: 12, st: 0.20, lt: 0.125, eq: true, name: 'listed shares or equity funds' },
    bond:  { m: 12, st: 'slab', lt: 0.125, name: 'listed bonds, debentures or gold ETFs' },
    unl:   { m: 24, st: 'slab', lt: 0.125, name: 'unlisted shares' },
    gold:  { m: 24, st: 'slab', lt: 0.125, name: 'physical gold, gold or international funds' },
    house: { m: 24, st: 'slab', lt: 0.125, prop: true, house: true, name: 'residential house' },
    land:  { m: 24, st: 'slab', lt: 0.125, prop: true, name: 'land or commercial building' },
    dold:  { m: 24, st: 'slab', lt: 0.125, name: 'debt funds bought before 1 April 2023' },
    debt:  { m: -1, st: 'slab', lt: 'slab', name: 'debt funds bought from 1 April 2023' }
  };
  var NEW = [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]];
  function slabs(reg, age, res) {
    if (reg === 'new') return NEW;
    var e = res ? [250000, 300000, 500000][age] : 250000;
    return [[e, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]].filter(function (s) { return s[0] >= e; });
  }
  function slabTax(x, b) { var t = 0, lo = 0; b.forEach(function (s) { if (x > lo) t += (Math.min(x, s[0]) - lo) * s[1]; lo = s[0]; }); return t; }
  function normalTax(x, reg, age, res) { // slab tax with the resident rebate
    var t = slabTax(x, slabs(reg, age, res));
    if (res && reg === 'new') t = x <= 1200000 ? 0 : Math.min(t, x - 1200000);
    if (res && reg === 'old' && x <= 500000) t = Math.max(0, t - 12500);
    return t;
  }
  function surRate(total, reg) {
    var s = 0;[[5e6, 0.10], [1e7, 0.15], [2e7, 0.25], [5e7, reg === 'new' ? 0.25 : 0.37]].forEach(function (st) { if (total > st[0]) s = st[1]; });
    return s;
  }
  function addMonths(dt, m) { var x = new Date(dt); x.setMonth(x.getMonth() + m); return x; }

  function show(id, on) { $(id).hidden = !on; }

  function calc() {
    var a = A[$('cx-type').value], buy = new Date($('cx-buy').value), sell = new Date($('cx-sell').value);
    var res = $('cx-res').value === '1', reg = $('cx-reg').value, age = +$('cx-age').value;
    var cost = num('cx-cost'), sale = num('cx-sale'), exp = num('cx-exp'), imp = num('cx-imp'), impY = +$('cx-impy').value;
    var other = num('cx-oth'), used = num('cx-used'), fmv = num('cx-fmv');
    var inv54 = num('cx-54'), inv54ec = num('cx-54ec');
    var notes = [], out = $('cx-out');
    show('cx-fmvw', a.eq && buy < new Date('2018-02-01'));
    show('cx-impw', !!a.prop); show('cx-impyw', !!a.prop && imp > 0);
    show('cx-54ecw', !!a.prop);
    show('cx-usedw', !!a.eq);
    show('cx-agew', res && reg === 'old');
    $('cx-54l').textContent = a.house ? 'Invested in a new residential house (₹)' : 'Invested in a residential house, if you own no more than one (₹)';
    if (isNaN(buy) || isNaN(sell) || sell < buy) { out.innerHTML = '<div class="verdict"><b>Check the dates</b>The sale date must be on or after the purchase date.</div>'; return; }

    var lt = a.m >= 0 && sell > addMonths(buy, a.m);
    var held = Math.floor((sell - buy) / 864e5);
    var costUsed = cost;
    if (a.eq && buy < new Date('2018-02-01') && fmv > 0) { // grandfathering of gains up to 31 January 2018
      costUsed = Math.max(cost, Math.min(fmv, sale));
      if (lt && costUsed > cost) notes.push('Grandfathering: your cost is taken as ' + inr(costUsed) + ' (31 January 2018 value, capped at the sale price).');
    }
    var net = sale - exp;
    var gain = net - costUsed - (a.prop ? imp : 0);

    // Indexation option for land or buildings bought before 23 July 2024 (resident individuals and HUFs only)
    var idxGain = null;
    if (a.prop && lt && res && buy < new Date('2024-07-23')) {
      var by = Math.max(2001, fy(buy)), sy = fy(sell);
      var ic = cost * cii(sy) / cii(by) + (imp ? imp * cii(sy) / cii(Math.max(2001, impY)) : 0);
      idxGain = net - ic;
      if (buy < new Date('2001-04-01')) notes.push('Bought before 1 April 2001: you may use the fair market value on 1 April 2001 (not above the stamp duty value then) as your cost. Enter it as the purchase cost.');
    }

    // Exemptions on long-term gains: house (s.82, old 54), bonds (s.85, old 54EC), any asset into a house (s.86, old 54F)
    function exempt(g) {
      if (!lt || g <= 0) return { ex: 0, why: [] };
      var ex = 0, why = [];
      if (inv54ec > 0 && a.prop) { var b = Math.min(inv54ec, 5000000, g); ex += b; why.push('bonds ' + inr(b)); }
      if (inv54 > 0) {
        var left = g - ex, h;
        if (a.house) h = Math.min(inv54, 1e8, left);
        else h = Math.min(left, net > 0 ? g * Math.min(inv54, 1e8) / net : 0);
        if (h > 0) { ex += h; why.push('new house ' + inr(h)); }
      }
      return { ex: Math.min(ex, g), why: why };
    }

    function taxOn(g, rate, isEq) {
      var e = exempt(g), taxable = Math.max(0, g - e.ex), eqFree = 0;
      if (isEq && lt) { eqFree = Math.min(Math.max(0, 125000 - used), taxable); taxable -= eqFree; }
      var total = other + taxable, base, sr = surRate(total, reg), basicLeft = 0;
      if (rate === 'slab') {
        base = normalTax(other + taxable, reg, age, res) - normalTax(other, reg, age, res);
        return { g: g, ex: e, eqFree: eqFree, taxable: taxable, rate: 'Your slab rate', tax: base * (1 + sr) * 1.04, sr: sr, basicLeft: 0 };
      }
      if (res) { // a resident can use any unused basic exemption against special-rate gains
        var lim = slabs(reg, age, res)[0][0];
        basicLeft = Math.min(taxable, Math.max(0, lim - other));
      }
      base = (taxable - basicLeft) * rate;
      var srCg = Math.min(sr, 0.15);
      return { g: g, ex: e, eqFree: eqFree, taxable: taxable, rate: pct(rate), tax: base * (1 + srCg) * 1.04, sr: srCg, basicLeft: basicLeft };
    }

    var rate = lt ? a.lt : a.st;
    var r1 = taxOn(gain, rate, a.eq), r2 = idxGain !== null ? taxOn(idxGain, 0.20, false) : null;
    var best = r2 && r2.tax < r1.tax ? r2 : r1;

    var term = a.m < 0 ? 'Short-term (always)' : lt ? 'Long-term' : 'Short-term';
    var h = '<div class="out">' +
      '<div><span>Holding</span><b>' + term + '</b><small>' + held + ' days held</small></div>' +
      '<div><span>Capital gain' + (best === r2 ? ' (indexed)' : '') + '</span><b>' + inr(best === r2 ? idxGain : gain) + '</b></div>' +
      '<div><span>Rate</span><b>' + (best === r2 ? '20% with indexation' : r1.rate) + '</b></div>' +
      '<div class="best"><span>Tax incl. cess</span><b>' + inr(gain > 0 || (r2 && idxGain > 0) ? best.tax : 0) + '</b></div></div>';

    if (gain <= 0 && !(r2 && idxGain > 0)) {
      notes.unshift('This is a capital loss of ' + inr(-gain) + '. ' + (lt ? 'A long-term loss can be set off only against long-term gains.' : 'A short-term loss can be set off against short or long-term gains.') + ' File your return by the due date to carry it forward for up to 8 years.');
    } else {
      var rows = [['Sale value less selling expenses', inr(net)], ['Cost' + (a.prop && imp ? ' and improvements' : '') + (best === r2 ? ' (indexed)' : ''), inr(net - best.g)], ['Capital gain', inr(best.g)]];
      if (best.ex.ex) rows.push(['Exempt by reinvestment (' + best.ex.why.join(', ') + ')', '−' + inr(best.ex.ex)]);
      if (best.eqFree) rows.push(['₹1.25 lakh yearly exemption on listed equity', '−' + inr(best.eqFree)]);
      rows.push(['Taxable gain', inr(best.taxable)]);
      if (best.basicLeft) rows.push(['Covered by your unused basic exemption', '−' + inr(best.basicLeft)]);
      if (best.sr) rows.push(['Surcharge rate', pct(best.sr)]);
      rows.push(['Tax with 4% cess', inr(best.tax)]);
      rows.push(['In hand after tax', inr(net - best.tax)]);
      h += '<table class="ctab"><tbody>' + rows.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody></table>';
      if (r2) {
        notes.unshift('You can choose: 12.5% without indexation gives ' + inr(r1.tax) + '; 20% with indexation (cost inflation index ' + cii(Math.max(2001, fy(buy))) + ' to ' + cii(fy(sell)) + ') gives ' + inr(r2.tax) + '. The lower one is shown.');
      }
    }
    if (a.prop && !res) notes.push('Non-resident seller: the buyer must deduct TDS at 12.5% plus surcharge and cess on the whole sale price, unless you get a lower deduction certificate. From 1 April 2026 a resident buyer can deposit it with their PAN, no TAN needed. Indexation is not available to non-residents.');
    else if (a.prop && sale >= 5000000) notes.push('The buyer deducts 1% TDS because the price is ₹50 lakh or more. It counts towards your tax.');
    if (a.prop && lt && inv54 > 0) notes.push('The new house must be bought within 1 year before or 2 years after the sale, or built within 3 years. Until then, park the money in the Capital Gains Account Scheme before your return due date.');
    if (inv54ec > 0 && a.prop && lt) notes.push('Bonds must be bought within 6 months of the sale; the cap is ₹50 lakh across both tax years.');
    if (a.eq && !lt) notes.push('Short-term gains on listed equity are taxed at 20% whatever your slab.');
    if (a === A.debt) notes.push('Debt funds bought from 1 April 2023 are taxed at your slab rate however long you hold them.');
    if (a.eq) notes.push('Share buybacks are taxed as capital gains from 1 April 2026: enter the buyback price as the sale value. Promoters pay extra.');
    notes.push('Rebate on special-rate gains is not shown. Surcharge on these gains is capped at 15%.');
    h += '<ul class="cnotes">' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>';
    out.innerHTML = h;
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  calc();
})();
