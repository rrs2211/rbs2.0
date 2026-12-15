/* Advance tax instalment planner and interest estimate (tax year 2026-27). Illustration only. */
(function () {
  'use strict';
  var root = document.getElementById('atcalc');
  if (!root) return;
  function $(id) { return document.getElementById(id); }
  function num(id) { var v = parseFloat(String($(id).value).replace(/,/g, '')); return isFinite(v) && v > 0 ? v : 0; }
  function inr(x) { x = Math.round(x); try { return '₹' + x.toLocaleString('en-IN'); } catch (e) { return '₹' + x; } }

  // New-regime tax estimate for an individual (slabs for tax year 2026-27), with 87A rebate and marginal relief.
  function newRegimeTax(gross, salaried) {
    var ti = Math.max(0, gross - (salaried ? 75000 : 0));
    var sl = [[400000, 0], [800000, .05], [1200000, .10], [1600000, .15], [2000000, .20], [2400000, .25], [Infinity, .30]];
    var t = 0, prev = 0;
    sl.forEach(function (s) { if (ti > prev) t += (Math.min(ti, s[0]) - prev) * s[1]; prev = s[0]; });
    if (ti <= 1200000) t = 0; else if (t > ti - 1200000) t = ti - 1200000;
    var sc = ti > 20000000 ? .25 : ti > 10000000 ? .15 : ti > 5000000 ? .10 : 0;
    return Math.round(t * (1 + sc) * 1.04);
  }

  var DUE = [['15 June 2026', .15, .12, 3], ['15 September 2026', .45, .36, 3], ['15 December 2026', .75, .75, 3], ['15 March 2027', 1, 1, 1]];

  function calc() {
    var type = $('at-type').value, senior = $('at-sr').checked;
    var tax = num('at-tax');
    if ($('at-useest').checked) {
      tax = newRegimeTax(num('at-inc'), type === 'sal');
      $('at-tax').value = tax;
    }
    var tds = num('at-tds');
    var net = Math.max(0, tax - tds);
    var out = $('at-out'), msg;
    if (senior && type === 'sal') {
      msg = '<p class="okk">No advance tax needed: resident senior citizens (60 or older) with no business or professional income are exempt. Pay any balance as self-assessment tax before filing.</p>';
      out.innerHTML = msg; return;
    }
    if (net < 10000) {
      out.innerHTML = '<p class="okk">No advance tax needed: tax after TDS and TCS is ' + inr(net) + ', below ₹10,000.</p>'; return;
    }
    var presum = type === 'pres';
    var rows = '', paidCum = 0, interest = 0, reqPrev = 0;
    var paid = [num('at-p1'), num('at-p2'), num('at-p3'), num('at-p4')];
    DUE.forEach(function (d, i) {
      var req = presum ? (i === 3 ? net : 0) : net * d[1];
      var inst = Math.max(0, req - reqPrev);
      reqPrev = req;
      paidCum += paid[i];
      var short = 0;
      if (req > 0) {
        var floor = presum ? net : net * d[2];
        if (paidCum < floor || (i >= 2 && paidCum < req)) short = Math.max(0, req - paidCum);
      }
      var base = Math.floor(short / 100) * 100;
      var it = base * 0.01 * d[3];
      interest += it;
      rows += '<tr><td>' + d[0] + '</td><td>' + (presum ? (i === 3 ? '100%' : '&ndash;') : Math.round(d[1] * 100) + '%') + '</td><td>' + inr(req) + '</td><td><b>' + inr(inst) + '</b></td><td>' + (short ? '<span class="bad">' + inr(it) + '</span>' : '&ndash;') + '</td></tr>';
    });
    out.innerHTML = '<p>Advance tax payable for the year: <b>' + inr(net) + '</b> (estimated tax ' + inr(tax) + ' less TDS/TCS ' + inr(tds) + ').</p>' +
      '<div class="tblwrap"><table class="tbl"><thead><tr><th>Due date</th><th>Cumulative %</th><th>Due by this date</th><th>This instalment</th><th>Interest if short*</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p style="margin-top:12px">Estimated interest for deferment (old section 234C, now 425): <b>' + inr(interest) + '</b>' + (paid.some(function (p) { return p > 0; }) ? '' : ' if nothing is paid. Enter what you have paid to see your actual figure.') + '</p>' +
      '<p class="muted">*1% a month on the shortfall: 3 months for each of the first three dates and 1 month for March. No interest for June or September if you paid at least 12% or 36%. If less than 90% is paid by 31 March, further interest of 1% a month applies from April until you pay (old 234B, now 424). Estimate only.</p>';
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) { el.addEventListener('input', calc); el.addEventListener('change', calc); });
  $('at-useest').addEventListener('change', function () { $('at-estbox').hidden = !this.checked; calc(); });
  calc();
})();
