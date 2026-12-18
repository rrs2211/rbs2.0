/* Loan EMI calculator with prepayment and a yearly schedule (emi-calculator.html, #emi-calc). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('emi-calc');
  if (!root) return;
  var num = function (id) { return Math.max(0, parseFloat($(id).value) || 0); };
  var inr = function (x) { return '₹' + Math.round(Math.max(0, x)).toLocaleString('en-IN'); };
  var lakh = function (x) { return x >= 1e7 ? '₹' + (x / 1e7).toFixed(2) + ' cr' : x >= 1e5 ? '₹' + (x / 1e5).toFixed(2) + ' lakh' : inr(x); };

  function emiFor(p, r, n) { if (p <= 0 || n <= 0) return 0; return r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n; }

  // Runs the loan month by month. pre = lump sum paid at the end of month preAt; mode 'tenure' keeps the EMI, 'emi' keeps the tenure.
  function run(p, r, n, pre, preAt, mode) {
    var bal = p, e = emiFor(p, r, n), m = 0, totInt = 0, years = [], y = null;
    while (bal > 0.5 && m < 1200) {
      m++;
      var i = bal * r, prin = Math.min(bal, e - i);
      if (prin <= 0) break;
      bal -= prin; totInt += i;
      var yi = Math.ceil(m / 12);
      if (!y || y.n !== yi) { y = { n: yi, prin: 0, int: 0, bal: 0 }; years.push(y); }
      y.prin += prin; y.int += i;
      if (pre > 0 && m === preAt && bal > 0) {
        var pp = Math.min(pre, bal); bal -= pp; y.prin += pp;
        if (mode === 'emi' && n - m > 0) e = emiFor(bal, r, n - m);
      }
      y.bal = bal;
    }
    return { emi: emiFor(p, r, n), months: m, interest: totInt, years: years, lastEmi: e };
  }

  function calc() {
    var p = num('em-p'), rate = num('em-r'), n = Math.round(num('em-y') * 12 + num('em-m')), r = rate / 1200;
    var pre = num('em-pre'), preAt = Math.round(num('em-preat')), mode = $('em-mode').value;
    var base = run(p, r, n, 0, 0, mode);
    $('em-emi').textContent = inr(base.emi);
    $('em-int').textContent = inr(base.interest);
    $('em-tot').textContent = inr(p + base.interest);
    var share = p + base.interest > 0 ? base.interest / (p + base.interest) : 0;
    $('em-bar').innerHTML = '<span class="pb-p" style="width:' + ((1 - share) * 100).toFixed(1) + '%">Principal ' + Math.round((1 - share) * 100) + '%</span><span class="pb-i" style="width:' + (share * 100).toFixed(1) + '%">Interest ' + Math.round(share * 100) + '%</span>';

    var res = base, out = $('em-preout');
    if (pre > 0 && preAt > 0 && preAt < n) {
      res = run(p, r, n, pre, preAt, mode);
      var saved = base.interest - res.interest;
      out.hidden = false;
      out.innerHTML = '<b>A prepayment of ' + inr(pre) + ' after month ' + preAt + ' saves ' + inr(saved) + ' in interest.</b>' +
        (mode === 'tenure'
          ? 'You keep paying ' + inr(base.emi) + ' a month and finish ' + (n - res.months) + ' months (' + ((n - res.months) / 12).toFixed(1) + ' years) early.'
          : 'Your tenure stays the same and the EMI drops to ' + inr(res.lastEmi) + ' a month.') +
        ' Reducing the tenure usually saves more interest than reducing the EMI.';
    } else { out.hidden = true; }

    var rows = res.years.map(function (y) {
      return '<tr><th scope="row">Year ' + y.n + '</th><td>' + inr(y.prin) + '</td><td>' + inr(y.int) + '</td><td>' + inr(y.bal) + '</td></tr>';
    }).join('');
    $('em-sched').innerHTML = '<table class="ctab ctab--num"><thead><tr><th scope="col">Loan year</th><th scope="col">Principal paid</th><th scope="col">Interest paid</th><th scope="col">Balance at year end</th></tr></thead><tbody>' + rows + '</tbody></table>';

    var y1 = res.years[0] || { prin: 0, int: 0 };
    var type = $('em-type').value, t = $('em-tax');
    if (type === 'home') {
      t.innerHTML = 'In year 1 you pay about ' + inr(y1.int) + ' interest and ' + inr(y1.prin) + ' principal. <b>Old regime, self-occupied house:</b> interest up to ₹2 lakh a year and principal within the ₹1.5 lakh 80C limit are deductible. <b>New regime:</b> no deduction for a self-occupied house; interest on a let-out house is still deductible against its rent. Compare both in the <a href="tax-regime-calculator">old vs new regime calculator</a>.';
    } else if (type === 'edu') {
      t.innerHTML = 'Interest on an education loan for higher studies is deductible in full for up to 8 years in the <b>old regime</b> (no deduction in the new regime). Year 1 interest: about ' + inr(y1.int) + '.';
    } else if (type === 'biz') {
      t.innerHTML = 'Interest on a loan used for business is a business expense in either regime. Year 1 interest: about ' + inr(y1.int) + '. Need a project report for the bank? <a href="project-report-bank-loan">See how we prepare them</a>.';
    } else {
      t.innerHTML = 'Interest on a personal or car loan for private use is not tax-deductible. Year 1 interest: about ' + inr(y1.int) + '.';
    }
    $('em-sum').textContent = lakh(p) + ' at ' + rate + '% for ' + (n / 12).toFixed(n % 12 ? 1 : 0) + ' years';
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  calc();
})();
