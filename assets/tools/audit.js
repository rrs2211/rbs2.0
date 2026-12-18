/* Tax audit applicability checker (tax-audit-applicability-checker.html, #audit).
   Tax year 2026-27, Income-tax Act, 2025: section 63 (old 44AB) read with the presumptive schemes in
   section 58 (old 44AD, 44ADA, 44AE). Limits are unchanged from the 1961 Act:
   business ₹1 crore, or ₹10 crore if cash receipts and cash payments are each within 5%;
   profession ₹50 lakh; presumptive business up to ₹2 crore (₹3 crore with cash receipts within 5%)
   at 8% (6% on digital receipts); presumptive profession up to ₹50 lakh (₹75 lakh) at 50%. */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var root = $('audit');
  if (!root) return;
  var num = function (id) { return Math.max(0, parseFloat($(id).value) || 0); };
  var inr = function (x) { return '₹' + Math.round(x).toLocaleString('en-IN'); };
  var big = function (x) { return x >= 1e7 ? '₹' + (x / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' crore' : x >= 1e5 ? '₹' + (x / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' lakh' : inr(x); };

  function calc() {
    var ent = $('au-ent').value, act = $('au-act').value;
    var to = num('au-to'), toCash = num('au-tocash'), payCash = $('au-paycash').value === '1';
    var gr = num('au-gr'), grCash = num('au-grcash');
    var prof = num('au-profit'), inc = num('au-inc');
    var reg = $('au-reg').value, optout = $('au-optout').value === '1', elig = $('au-elig').value === '1';
    var hasB = act !== 'prof', hasP = act !== 'biz', indlike = ent === 'ind';
    ['au-tow', 'au-tocashw', 'au-paycashw'].forEach(function (id) { $(id).hidden = !hasB; });
    ['au-grw', 'au-grcashw', 'au-eligw'].forEach(function (id) { $(id).hidden = !hasP; });
    $('au-regw').hidden = !indlike; $('au-optoutw').hidden = !(hasB && ent !== 'co' && ent !== 'llp');

    var exLimit = !indlike ? 0 : reg === 'new' ? 400000 : 250000;
    var reasons = [], fine = [], steps = [];

    // Presumptive eligibility
    var cashRecOk = to > 0 ? toCash / to <= 0.05 : true;
    var bLimit = cashRecOk ? 30000000 : 20000000;
    var pLimit = (gr > 0 ? grCash / gr <= 0.05 : true) ? 7500000 : 5000000;
    var presEntOk = ent === 'ind' || ent === 'firm'; // resident individual, HUF or partnership firm (not LLP or company)
    var bPresOk = hasB && presEntOk && to <= bLimit && !optout;
    var pPresOk = hasP && elig && (ent === 'ind' || ent === 'firm') && gr <= pLimit;
    var deemedB = hasB ? (to - toCash) * 0.06 + toCash * 0.08 : 0;
    var deemedP = hasP ? gr * 0.5 : 0;
    var deemed = deemedB + deemedP;

    var bDeclared = hasB && bPresOk && prof >= deemed; // declares at least the deemed profit under s.58(2)
    var pDeclared = hasP && pPresOk && prof >= deemed;
    if (hasB) {
      var bigLimit = cashRecOk && payCash;
      var lim = bigLimit ? 1e8 : 1e7;
      steps.push('Business turnover ' + big(to) + ' against a limit of ' + big(lim) + (bigLimit ? ' (cash receipts and cash payments each within 5%)' : cashRecOk ? ' (cash payments above 5%, so the ₹10 crore limit is not available)' : ' (cash receipts above 5%)') + '.');
      if (to > lim && !bDeclared) reasons.push('Your business turnover of ' + big(to) + ' is above ' + big(lim) + '.');
      else if (to > lim) fine.push('Turnover is above ' + big(lim) + ', but you declare at least the presumptive profit within the ' + big(bLimit) + ' limit, so section 63(2) excludes you.');
    }
    if (hasP) {
      steps.push('Professional receipts ' + big(gr) + ' against a limit of ₹50 lakh.');
      if (gr > 5000000 && !pDeclared) reasons.push('Your professional receipts of ' + big(gr) + ' are above ₹50 lakh.');
      else if (gr > 5000000) fine.push('Receipts are above ₹50 lakh, but you declare at least 50% presumptive profit within the ' + big(pLimit) + ' limit.');
    }
    var presOk = (hasB ? bPresOk : true) && (hasP ? pPresOk : true);
    if (presOk && (to || gr)) {
      steps.push('You can use the presumptive scheme. Its profit for you is ' + big(deemed) + ' (' + (hasB ? '6% of digital and 8% of cash turnover' : '') + (hasB && hasP ? ', plus ' : '') + (hasP ? '50% of professional receipts' : '') + '); you will declare ' + big(prof) + '.');
      if (prof < deemed && !reasons.length) {
        if (inc > exLimit) reasons.push('You can use the presumptive scheme but declare profit (' + big(prof) + ') below its rate (' + big(deemed) + '), and your total income of ' + big(inc) + ' is above ' + (indlike ? 'the basic exemption limit of ' + big(exLimit) : 'nil') + '.' + (hasB ? ' <em>Under the 2025 Act this applies to an eligible business even if it never opted into the scheme; this is a change from section 44AB, and views differ, so check it with us.</em>' : ''));
        else fine.push('You declare profit below the presumptive rate, but your total income is within the basic exemption limit, so no audit.');
      } else if (prof >= deemed && !fine.length) fine.push('You declare at least the presumptive profit, so that rule does not bring an audit.');
    } else if (to || gr) {
      steps.push('Presumptive scheme: not available to you' + (hasB && !presEntOk ? ' (LLPs and companies cannot use it)' : hasB && optout ? ' (you opted out within the last 5 years)' : hasB && to > bLimit ? ' (turnover above ' + big(bLimit) + ')' : hasP && !elig ? ' (your profession is not one of the listed ones)' : hasP && gr > pLimit ? ' (receipts above ' + big(pLimit) + ')' : '') + '. Only the turnover limits apply.');
    }
    if (optout && hasB && ent !== 'co' && ent !== 'llp') {
      if (inc > exLimit) reasons.push('You left the presumptive scheme within 5 years of opting in, so you must keep books and get them audited for the next 5 years while your income is above the basic exemption limit.');
      else fine.push('You left the presumptive scheme within 5 years, but your income is within the basic exemption limit this year.');
    }

    var v = $('au-v');
    if (reasons.length) {
      v.className = 'verdict verdict--y';
      v.innerHTML = '<b>Yes, a tax audit is required for tax year 2026-27</b><ul>' + reasons.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' +
        'Due date for the audit report: <b>30 September 2027</b> (one month before the 31 October 2027 return due date). Missing it can cost 0.5% of turnover, up to ₹1.5 lakh.';
    } else {
      v.className = 'verdict';
      v.innerHTML = '<b>No tax audit under section 63 on these figures</b>' + (fine.length ? fine.join(' ') : 'Your turnover and receipts are within the limits.') +
        ' You may still need to keep books of account if income or turnover crosses the section 62 limits.';
    }
    var extra = [];
    if (ent === 'co') extra.push('A company is audited under the Companies Act every year anyway. The tax audit report is still separate.');
    if (ent === 'llp') extra.push('An LLP needs a statutory audit under the LLP Act if turnover is above ₹40 lakh or contribution above ₹25 lakh. LLPs cannot use the presumptive scheme.');
    $('au-steps').innerHTML = steps.concat(extra).map(function (s) { return '<li>' + s + '</li>'; }).join('');
  }
  Array.prototype.forEach.call(root.querySelectorAll('input,select'), function (el) {
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  calc();
})();
