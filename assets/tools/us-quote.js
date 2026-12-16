/* US tax quote estimator (us-tax-quote.html).
   PRICES are indicative fee ranges in US dollars: [low, high]. These are the defaults; change them
   in the admin panel at /admin (Prices tab), which overrides them without a code change; the page and
   the enquiry email both read from this table. The final quote is always fixed after review. */
(function () {
  'use strict';
  var PRICES = {
    // Main return (pick one)
    res:      { label: 'Form 1040, US resident (H-1B, L-1, green card)', p: [175, 250] },
    abroad:   { label: 'Form 1040, US citizen or green card holder living abroad', p: [250, 350] },
    nr:       { label: 'Form 1040-NR, nonresident', p: [200, 275] },
    dual:     { label: 'Dual-status return (year you arrived or left)', p: [350, 500] },
    none:     { label: 'No individual return', p: [0, 0] },
    // Add-ons
    state:    { label: 'State return', p: [75, 100], each: true },
    fbar:     { label: 'FBAR (FinCEN 114), up to 5 accounts', p: [50, 75] },
    fbarx:    { label: 'Extra FBAR accounts beyond 5', p: [10, 10], each: true },
    f8938:    { label: 'Form 8938 (FATCA)', p: [50, 75] },
    ftc:      { label: 'Indian income with foreign tax credit (Form 1116)', p: [75, 125] },
    rental:   { label: 'Rental property (Schedule E)', p: [100, 150], each: true },
    schc:     { label: 'Self-employment or 1099 income (Schedule C)', p: [150, 250] },
    stocks:   { label: 'Stock sales, RSUs or ESPP', p: [50, 100] },
    pfic:     { label: 'Indian mutual fund or ETF (Form 8621)', p: [75, 100], each: true },
    itin:     { label: 'ITIN application (Form W-7)', p: [150, 200], each: true },
    f3520:    { label: 'Large gift or inheritance from abroad (Form 3520)', p: [100, 150] },
    // Business
    llc:      { label: 'Foreign-owned LLC: Form 5472 with pro forma 1120', p: [350, 450] },
    f1065:    { label: 'Partnership or multi-member LLC (Form 1065)', p: [700, 1000] },
    f1120s:   { label: 'S corporation (Form 1120-S)', p: [800, 1100] },
    f1120:    { label: 'C corporation (Form 1120)', p: [900, 1300] },
    de:       { label: 'Delaware franchise tax or state annual report', p: [100, 150] },
    // Catch-up
    stream:   { label: 'Streamlined procedure certification and statement', p: [150, 250] }
  };

  // The admin panel (/admin) can override any range; the site injects those as window.RBS_PRICES.usQuote.
  window.RBS_US_PRICE_DEFAULTS = JSON.parse(JSON.stringify(PRICES));
  var over = (window.RBS_PRICES && window.RBS_PRICES.usQuote) || {};
  Object.keys(over).forEach(function (k) {
    var v = over[k];
    if (PRICES[k] && v && v.length === 2 && isFinite(v[0]) && isFinite(v[1])) PRICES[k].p = [Number(v[0]), Number(v[1])];
  });

  var d = document, root = d.getElementById('qe');
  if (!root) return;
  var $ = function (id) { return d.getElementById(id); };
  var usd = function (x) { return '$' + Math.round(x).toLocaleString('en-US'); };
  var num = function (id) { var el = $(id); var v = el ? parseInt(el.value, 10) : 0; return isNaN(v) || v < 0 ? 0 : Math.min(v, 99); };
  var on = function (id) { var el = $(id); return !!(el && el.checked); };

  function calc() {
    var lines = [], lo = 0, hi = 0;
    function add(key, qty) {
      var it = PRICES[key]; qty = qty === undefined ? 1 : qty;
      if (!it || !qty) return;
      var a = it.p[0] * qty, b = it.p[1] * qty;
      lo += a; hi += b;
      lines.push([it.label + (qty > 1 ? ' × ' + qty : ''), a === b ? usd(a) : usd(a) + '–' + usd(b)]);
    }
    var main = (root.querySelector('input[name=q-main]:checked') || {}).value || 'res';
    add(main);
    add('state', num('q-state'));
    var acc = num('q-acc');
    if (acc > 0) { add('fbar'); if (acc > 5) add('fbarx', acc - 5); }
    if (on('q-8938')) add('f8938');
    if (on('q-ftc')) add('ftc');
    add('rental', num('q-rent'));
    if (on('q-schc')) add('schc');
    if (on('q-stocks')) add('stocks');
    add('pfic', num('q-pfic'));
    add('itin', num('q-itin'));
    if (on('q-3520')) add('f3520');
    var biz = (root.querySelector('input[name=q-biz]:checked') || {}).value || '';
    if (biz) add(biz);
    if (on('q-de')) add('de');

    var yrs = Math.max(1, num('q-years') || 1), stream = on('q-stream');
    var perYearLo = lo, perYearHi = hi;
    if (yrs > 1) {
      lo = perYearLo * yrs; hi = perYearHi * yrs;
      lines.push(['× ' + yrs + ' tax years', '']);
    }
    if (stream) { var s = PRICES.stream.p; lo += s[0]; hi += s[1]; lines.push([PRICES.stream.label, usd(s[0]) + '–' + usd(s[1])]); }

    $('q-range').textContent = lo === 0 && hi === 0 ? 'Pick a return' : (lo === hi ? usd(lo) : usd(lo) + ' – ' + usd(hi));
    var ul = $('q-lines'); ul.innerHTML = '';
    lines.forEach(function (l) {
      var li = d.createElement('li'), a = d.createElement('span'), b = d.createElement('span');
      a.textContent = l[0]; b.textContent = l[1]; li.appendChild(a); li.appendChild(b); ul.appendChild(li);
    });
    $('q-f-range').value = lo === hi ? usd(lo) : usd(lo) + ' to ' + usd(hi);
    $('q-f-items').value = lines.map(function (l) { return l[0] + (l[1] ? ': ' + l[1] : ''); }).join('\n');
  }

  root.addEventListener('input', calc);
  root.addEventListener('change', calc);
  calc();
})();
