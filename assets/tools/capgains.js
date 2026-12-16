/* India capital gains calculator on tools.html (#cg). Rates in force from 23 July 2024, unchanged for tax year 2026-27. */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  if (!$('cg')) return;
  var inr = function (x) { return (x < 0 ? '−₹' : '₹') + Math.round(Math.abs(x)).toLocaleString('en-IN'); };
  // months: holding needed to be long-term (more than this many months); st/lt: rate, or 'slab'
  var A = {
    eq:    { m: 12, st: 0.20, lt: 0.125, ex: true,  name: 'Listed shares or equity mutual funds (STT paid)' },
    bond:  { m: 12, st: 'slab', lt: 0.125, name: 'Listed bonds, debentures or gold ETFs' },
    unl:   { m: 24, st: 'slab', lt: 0.125, name: 'Unlisted shares, gold or international funds' },
    prop:  { m: 24, st: 'slab', lt: 0.125, name: 'Land or building' },
    debt:  { m: 0,  st: 'slab', lt: 'slab', name: 'Debt mutual funds bought on or after 1 April 2023' }
  };
  function calc() {
    var a = A[$('c-type').value], buy = new Date($('c-buy').value), sell = new Date($('c-sell').value);
    var cost = parseFloat($('c-cost').value) || 0, sale = parseFloat($('c-sale').value) || 0, exp = parseFloat($('c-exp').value) || 0;
    var slab = parseFloat($('c-slab').value) || 0, used = parseFloat($('c-used').value) || 0;
    var note = $('c-note'), gain = sale - cost - exp;
    if (isNaN(buy) || isNaN(sell) || sell < buy) { $('c-term').textContent = '–'; $('c-gain').textContent = inr(gain); $('c-tax').textContent = '–'; note.textContent = 'Enter a sale date after the purchase date.'; return; }
    var lim = new Date(buy); lim.setMonth(lim.getMonth() + a.m);
    var lt = a.m > 0 && sell > lim;
    var rate = lt ? a.lt : a.st, taxable = Math.max(0, gain), msg = [];
    if (lt && a.ex) {
      var free = Math.max(0, 125000 - used), use = Math.min(free, taxable);
      taxable -= use;
      if (use > 0) msg.push(inr(use) + ' is covered by the ₹1.25 lakh yearly exemption for listed equity.');
    }
    var r = rate === 'slab' ? slab : rate, tax = taxable * r * 1.04;
    $('c-term').textContent = a.m === 0 ? 'Always short-term' : lt ? 'Long-term' : 'Short-term';
    $('c-gain').textContent = inr(gain);
    $('c-rate').textContent = rate === 'slab' ? 'Slab rate (' + Math.round(slab * 100) + '%)' : (r * 100).toFixed(1).replace('.0', '') + '%';
    $('c-tax').textContent = gain <= 0 ? '₹0' : inr(tax);
    if (gain < 0) msg.push('This is a capital loss. File your return on time to carry it forward for up to eight years.');
    if (a === A.prop && lt && buy < new Date('2024-07-23')) msg.push('Bought before 23 July 2024? A resident individual or HUF can instead pay 20% on the indexed gain if that is lower. We compare both for you.');
    if (a === A.prop && sale >= 5000000) msg.push('The buyer must deduct TDS on a property of ₹50 lakh or more (more for an NRI seller).');
    msg.push('Includes 4% cess. Surcharge is extra at higher incomes (capped at 15% on these gains).');
    note.textContent = msg.join(' ');
  }
  ['c-type', 'c-buy', 'c-sell', 'c-cost', 'c-sale', 'c-exp', 'c-slab', 'c-used'].forEach(function (id) { $(id).addEventListener('input', calc); $(id).addEventListener('change', calc); });
  calc();
})();
