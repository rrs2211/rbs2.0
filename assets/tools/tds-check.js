/* TDS applicability checker (tds-applicability-checker.html, #tdsk). Needs tds-data.js first.
   Builds a personal TDS chart: which payments this payer must deduct TDS on, above what limit, at what rate. */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('tdsk'), D = window.RB_TDS;
  if (!root || !D) return;
  var inr = function (x) { return '₹' + Math.round(x).toLocaleString('en-IN'); };
  var pct = function (r) { return (Math.round(r * 10000) / 100) + '%'; };
  var big = function (x) { return x >= 1e7 ? '₹' + x / 1e7 + ' crore' : x >= 1e5 ? '₹' + x / 1e5 + ' lakh' : inr(x); };

  function thText(r, cls) {
    switch (r.tt) {
      case 'single+agg': return 'Above ' + big(r.th) + ' a payment or ' + big(r.th2) + ' a year';
      case 'agg': return r.id === 'intbank' ? 'Above ₹50,000 a year (₹1 lakh for seniors)' : r.id === 'vda' ? 'Above ' + big(cls === 'ind' ? r.thInd : r.th) + ' a year' : 'Above ' + big(r.th) + ' a year';
      case 'month': return 'Rent above ' + big(r.th) + ' a month';
      case 'ge': return big(r.th) + ' or more';
      case 'excess': return 'On purchases above ' + big(r.th) + ' a year from one seller';
      case 'txn': return 'Above ' + big(r.th) + ' a win';
      default: return 'No threshold';
    }
  }
  function rateText(r) {
    var t = r.rate;
    if (t.nri) return 'Treaty or Act rate';
    if (r.id === 'nriprop') return 'About 13% to 14.95%';
    if (t.all !== undefined) return pct(t.all);
    if (t.ind !== undefined) return pct(t.ind) + ' to individuals and HUFs, ' + pct(t.other) + ' to others';
    return pct(t.co) + ' to companies, ' + pct(t.other) + ' to others';
  }

  function calc() {
    var payer = $('tk-payer').value, aud = $('tk-aud').value === '1', bigTo = $('tk-big').value === '1';
    var cls = payer === 'ind' ? (aud ? 'inda' : 'ind') : payer;
    $('tk-audw').hidden = payer !== 'ind';
    $('tk-bigw').hidden = payer === 'ind' && !aud;
    var yes = [], no = [];
    D.rows.forEach(function (r) {
      var w = r.who, must;
      if (w.indexOf('any') >= 0) must = true;
      else if (w.indexOf('big') >= 0) must = cls !== 'ind' && bigTo;
      else must = w.indexOf(cls) >= 0;
      if (w.indexOf('bank') >= 0 || w.indexOf('mf') >= 0) must = null; // deducted by the bank or fund, not by you
      (must ? yes : no).push([r, must]);
    });
    var row = function (x) {
      var r = x[0], must = x[1];
      var verdict = must ? '<span class="tag tag--y">Yes</span>' : must === null ? '<span class="tag">Deducted by the ' + (r.id === 'mf' ? 'fund' : 'bank') + '</span>' :
        (r.m194 && cls === 'ind' ? '<span class="tag">No, unless above ₹50 lakh a year (194M)</span>' : '<span class="tag tag--n">No</span>');
      return '<tr><th scope="row">' + r.label + (r.note && must ? '<small>' + r.note + '</small>' : '') + '</th><td data-l="Must you deduct?">' + verdict + '</td><td data-l="Threshold">' + thText(r, cls) + '</td><td data-l="Rate">' + rateText(r) + '</td><td data-l="Section">' + r.old + '<small>' + r.sec + '</small></td>' +
        '<td>' + (must && !r.rate.nri ? '<a href="tds-calculator#type=' + r.id + '">Calculate</a>' : '') + '</td></tr>';
    };
    var head = '<thead><tr><th scope="col">Payment</th><th scope="col">Must you deduct?</th><th scope="col">Threshold</th><th scope="col">Rate</th><th scope="col">Section (old, new)</th><th scope="col"><span class="vh">Calculator</span></th></tr></thead>';
    $('tk-yes').innerHTML = '<table class="ctab ctab--wide">' + head + '<tbody>' + yes.map(row).join('') + '</tbody></table>';
    $('tk-no').innerHTML = '<table class="ctab ctab--wide">' + head + '<tbody>' + no.map(row).join('') + '</tbody></table>';
    $('tk-nocount').textContent = no.length;

    var s;
    if (cls === 'ind') {
      s = '<b>You deduct TDS on only a few payments</b>As an individual or HUF within the tax-audit limit last year, you deduct TDS on rent above ₹50,000 a month (2%), on buying property of ₹50 lakh or more (1%), on contract work, professional fees or commission above ₹50 lakh in the year (2%), and on payments to non-residents, crypto and winnings. For the first three you pay with your PAN; you do not need a TAN.';
    } else {
      s = '<b>You must deduct TDS on ' + yes.length + ' kinds of payment</b>' + (cls === 'inda' ? 'Your turnover last year was above the tax-audit limit, so the business TDS rules apply to you this year. ' : '') +
        'You need a TAN, must deposit TDS by the 7th of the next month (30 April for March), file quarterly TDS returns and issue TDS certificates.' + (bigTo ? ' With turnover above ₹10 crore you also deduct 0.1% on purchases above ₹50 lakh from any one seller.' : '');
    }
    $('tk-v').innerHTML = s + ' If the payee has no valid PAN, deduct at 20% or the normal rate, whichever is higher.';
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  calc();
})();
