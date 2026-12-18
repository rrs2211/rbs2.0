/* TDS calculator (tds-calculator.html, #tdsc). Needs tds-data.js first.
   Works out whether TDS applies to one payment, the amount, the deposit due date, and interest for
   late deduction or deposit (s.398, old 201(1A): 1% a month for not deducting, 1.5% a month for
   deducting but not depositing; a part of a month counts as a full month). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('tdsc'), D = window.RB_TDS;
  if (!root || !D) return;
  var num = function (id) { return Math.max(0, parseFloat($(id).value) || 0); };
  var inr = function (x) { return '₹' + Math.round(x).toLocaleString('en-IN'); };
  var pct = function (r) { return (Math.round(r * 10000) / 100) + '%'; };
  var byId = {};
  var sel = $('tc-type');
  D.rows.forEach(function (r) {
    byId[r.id] = r;
    var o = d.createElement('option'); o.value = r.id; o.textContent = r.label + ' (' + r.old + ')'; sel.appendChild(o);
  });
  // Pre-select from the link (#type=rentb), as used by the applicability checker
  var m = /type=([a-z0-9]+)/.exec(location.hash);
  if (m && byId[m[1]]) sel.value = m[1];

  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var fmt = function (dt) { return dt.getDate() + ' ' + MON[dt.getMonth()] + ' ' + dt.getFullYear(); };
  function dueDate(r, paid) {
    if (isNaN(paid)) return null;
    var y = paid.getFullYear(), mo = paid.getMonth();
    if (['property', 'renti', 'big194m'].indexOf(r.id) >= 0) return new Date(y, mo + 2, 0); // 30 days from month end
    if (mo === 2) return new Date(y, 3, 30); // March: 30 April
    return new Date(y, mo + 1, 7);
  }
  function monthsBetween(a, b) { // months or part of a month, counted from a to b
    if (isNaN(a) || isNaN(b) || b <= a) return 0;
    var mths = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + 1;
    return Math.max(1, mths);
  }
  function rateFor(r, payee, amt) {
    if (r.id === 'nriprop') return amt > 1e7 ? 0.1495 : amt > 5e6 ? 0.143 : 0.13;
    var t = r.rate;
    if (t.all !== undefined) return t.all;
    if (t.ind !== undefined) return payee === 'ind' ? t.ind : t.other;
    if (t.co !== undefined) return payee === 'co' ? t.co : t.other;
    return null;
  }

  function calc() {
    var r = byId[sel.value], payee = $('tc-payee').value, pan = $('tc-pan').value === '1';
    var amt = num('tc-amt'), prior = num('tc-prior'), sv = num('tc-sv'), months = Math.max(1, Math.round(num('tc-months')) || 1);
    var senior = $('tc-senior').checked, f15 = $('tc-15').checked, ldc = $('tc-ldc').value === '' ? null : num('tc-ldc') / 100;
    var tt = r.tt;
    $('tc-amtl').textContent = tt === 'month' ? 'Rent for the month (₹)' : r.id === 'property' || r.id === 'nriprop' ? 'Sale price (₹)' : 'This payment (₹)';
    $('tc-priorw').hidden = !(tt === 'agg' || tt === 'single+agg' || tt === 'excess');
    $('tc-svw').hidden = r.id !== 'property';
    $('tc-monthsw').hidden = r.id !== 'renti';
    $('tc-seniorw').hidden = r.id !== 'intbank';
    $('tc-15w').hidden = !r.form15;
    $('tc-ldcw').hidden = r.id === 'nri';

    var applies = false, base = amt, why = '';
    var th = r.id === 'intbank' && senior ? r.thSenior : r.th;
    var total = prior + amt;
    switch (tt) {
      case 'single+agg':
        if (amt > r.th) { applies = true; base = amt; why = 'This single payment is above ' + inr(r.th) + '.'; }
        if (total > r.th2) { applies = true; base = prior > r.th2 ? amt : total; why = 'Payments this year (' + inr(total) + ') are above ' + inr(r.th2) + (prior > r.th2 || amt > r.th ? '.' : ', so TDS applies to the whole ' + inr(total) + ', including earlier payments.'); }
        if (!applies) why = 'Not above ' + inr(r.th) + ' for this payment or ' + inr(r.th2) + ' for the year.';
        break;
      case 'agg':
        if (total > th) { applies = true; base = prior > th ? amt : total; why = 'Payments this year (' + inr(total) + ') are above ' + inr(th) + (prior > th ? '.' : ', so TDS applies to the whole ' + inr(total) + ', including earlier payments.'); }
        else why = 'The year\'s total (' + inr(total) + ') is not above ' + inr(th) + '.';
        break;
      case 'month':
        if (amt > th) { applies = true; base = r.id === 'renti' ? amt * months : amt; why = 'Rent is above ' + inr(th) + ' a month.' + (r.id === 'renti' ? ' TDS is on ' + months + ' month' + (months > 1 ? 's' : '') + ' of rent, deducted from the last month\'s rent.' : ''); }
        else why = 'Rent is not above ' + inr(th) + ' a month.';
        break;
      case 'ge':
        var v = Math.max(amt, sv);
        if (v >= th) { applies = true; base = v; why = (sv > amt ? 'The stamp duty value' : 'The price') + ' is ₹50 lakh or more; TDS is on ' + inr(v) + '.'; }
        else why = 'Both the price and the stamp duty value are below ₹50 lakh.';
        break;
      case 'excess':
        if (total > th) { applies = true; base = total - Math.max(prior, th); why = 'Purchases from this seller this year (' + inr(total) + ') are above ' + inr(th) + '; TDS is on the part above it.'; }
        else why = 'Purchases from this seller this year are not above ' + inr(th) + '.';
        break;
      case 'txn':
        if (amt > th) { applies = true; why = 'The winning is above ' + inr(th) + '.'; } else why = 'The winning is not above ' + inr(th) + '.';
        break;
      default: applies = true; why = 'There is no threshold for this payment.';
    }
    if (applies && f15) { applies = false; why = 'The payee gave you Form 15G or 15H, so no TDS. Keep the form on file and report it.'; }

    var rate = rateFor(r, payee, Math.max(amt, sv)), out = $('tc-out'), v = $('tc-v');
    if (r.id === 'nri') {
      v.innerHTML = '<b>TDS applies, at the treaty or Act rate</b>Every taxable payment to a non-resident needs TDS, with no threshold. The rate depends on the income, the tax treaty and the payee\'s documents (tax residency certificate, Form 10F). <a href="contact">Talk to us</a> before you pay.';
      out.innerHTML = ''; $('tc-late').hidden = true; return;
    }
    var noPanRate = r.noPan || D.noPan;
    var used = rate, basis = 'Rate for this payment';
    if (applies && ldc !== null) { used = ldc; basis = 'Rate in your lower deduction certificate'; }
    if (applies && !pan) { used = Math.max(rate, noPanRate); basis = 'Higher rate because the payee has no valid PAN'; }
    var tds = applies ? base * used : 0;
    if (r.id === 'renti' && applies && !pan) tds = Math.min(tds, amt); // capped at the last month's rent
    v.innerHTML = '<b>' + (applies ? 'Yes, deduct TDS' : 'No TDS on this payment') + '</b>' + why + (r.note ? ' ' + r.note : '');
    var paid = new Date($('tc-date').value), dedOn = new Date($('tc-dedd').value);
    var due = applies ? dueDate(r, isNaN(dedOn) || dedOn < paid ? paid : dedOn) : null; // due date runs from the month of deduction
    out.innerHTML =
      '<div><span>' + basis + '</span><b>' + (applies ? pct(used) : '–') + '</b></div>' +
      '<div class="best"><span>TDS to deduct</span><b>' + inr(tds) + '</b></div>' +
      '<div><span>Pay to the payee now</span><b>' + inr(Math.max(0, amt - tds)) + '</b></div>' +
      '<div><span>Deposit with the government by</span><b class="sm">' + (due ? fmt(due) : '–') + '</b></div>' +
      '<div><span>Section, new Act (old)</span><b class="sm">' + r.sec + ' (' + r.old + ')</b></div>';

    // Late deduction or deposit interest
    var late = $('tc-late');
    late.hidden = !applies;
    if (applies) {
      var dd = new Date($('tc-dedd').value), dp = new Date($('tc-depd').value), lines = [];
      var m1 = monthsBetween(paid, dd), i1 = tds * 0.01 * m1;
      var m2 = monthsBetween(dd, dp), i2 = 0;
      if (!isNaN(dd) && !isNaN(dp) && due && dp > due) i2 = tds * 0.015 * m2;
      if (i1) lines.push('Deducted late: 1% × ' + m1 + ' month' + (m1 > 1 ? 's' : '') + ' = ' + inr(i1));
      if (i2) lines.push('Deposited after the due date: 1.5% × ' + m2 + ' month' + (m2 > 1 ? 's' : '') + ' = ' + inr(i2));
      $('tc-int').innerHTML = lines.length ? '<b>Interest payable: ' + inr(i1 + i2) + '</b>' + lines.join('. ') + '. Pay it with the TDS, before you file the TDS return.' : '<b>No interest</b>If you deduct on the payment date and deposit by the due date, no interest is payable.';
    }
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  window.addEventListener('hashchange', function () { var h = /type=([a-z0-9]+)/.exec(location.hash); if (h && byId[h[1]]) { sel.value = h[1]; calc(); } });
  calc();
})();
