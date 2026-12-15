/* Old (Income-tax Act, 1961) to new (Income-tax Act, 2025) section finder.
   Compiled from published concordances, cross-checked where they disagree; the official
   utility on incometaxindia.gov.in is the final word. Rows: [old, new, subject, group] */
(function () {
  'use strict';
  var D = [
    ['2', '2', 'Definitions', 'Basics'],
    ['3', '3', 'Previous year, now "tax year"', 'Basics'],
    ['4', '4', 'Charge of income tax', 'Basics'],
    ['5', '5', 'Scope of total income', 'Basics'],
    ['6', '6', 'Residence in India (resident, RNOR, non-resident)', 'Basics'],
    ['9', '9', 'Income deemed to accrue or arise in India', 'Basics'],
    ['10', '11 and Schedules II to VII', 'Exempt incomes', 'Exemptions'],
    ['10(1)', 'Schedule II', 'Agricultural income', 'Exemptions'],
    ['10(2A)', 'Schedule III', "Partner's share of firm profit", 'Exemptions'],
    ['10(5)', 'Schedule III', 'Leave travel concession (LTC)', 'Exemptions'],
    ['10(10)', '19', 'Gratuity', 'Salary'],
    ['10(10AA)', '19', 'Leave encashment on retirement', 'Salary'],
    ['10(10C)', '19', 'Voluntary retirement compensation', 'Salary'],
    ['10(10D)', 'Schedule II', 'Life insurance maturity proceeds', 'Exemptions'],
    ['10(11)', 'Schedule II', 'PPF and provident fund payments', 'Exemptions'],
    ['10(11A)', 'Schedule II', 'Sukanya Samriddhi payments', 'Exemptions'],
    ['10(12)', 'Schedule II', 'Recognised provident fund balance', 'Exemptions'],
    ['10(12A)', 'Schedule II', 'NPS withdrawal on closure', 'Exemptions'],
    ['10(13A)', 'Schedule III', 'House rent allowance (HRA)', 'Salary'],
    ['10(14)', 'Schedule III', 'Special allowances', 'Salary'],
    ['10(16)', 'Schedule II', 'Scholarships for education', 'Exemptions'],
    ['14', '13', 'Heads of income', 'Basics'],
    ['14A', '14', 'Expenses on exempt income', 'Business'],
    ['15', '15', 'Salaries: charge', 'Salary'],
    ['16', '19', 'Standard deduction, professional tax', 'Salary'],
    ['17', '16, 17 and 18', 'Salary, perquisites, profits in lieu of salary', 'Salary'],
    ['22', '20', 'House property: charge', 'House property'],
    ['23', '21', 'Annual value', 'House property'],
    ['24', '22', 'Deductions from house property (30%, home-loan interest)', 'House property'],
    ['25A', '23', 'Arrears of rent and unrealised rent', 'House property'],
    ['26', '24', 'Co-owned property', 'House property'],
    ['27', '25', 'Deemed owner', 'House property'],
    ['28', '26', 'Profits and gains of business or profession', 'Business'],
    ['29', '27', 'Computing business income', 'Business'],
    ['30', '28', 'Rent, rates, repairs of buildings', 'Business'],
    ['32', '33', 'Depreciation', 'Business'],
    ['37', '34', 'General business expenditure', 'Business'],
    ['40', '35', 'Amounts not deductible', 'Business'],
    ['43B', '37', 'Deduction only on actual payment (incl. MSME dues)', 'Business'],
    ['44AA', '62', 'Books of account', 'Business'],
    ['44AB', '63', 'Tax audit', 'Business'],
    ['44AD', '58', 'Presumptive tax: small business', 'Business'],
    ['44ADA', '58', 'Presumptive tax: professionals', 'Business'],
    ['44AE', '58', 'Presumptive tax: goods carriages', 'Business'],
    ['45', '67', 'Capital gains: charge', 'Capital gains'],
    ['46', '68', 'Distribution on liquidation', 'Capital gains'],
    ['46A', '69', 'Buyback of shares', 'Capital gains'],
    ['47', '70', 'Transactions not regarded as transfer', 'Capital gains'],
    ['48', '72', 'Computing capital gains', 'Capital gains'],
    ['49', '73', 'Cost in special cases (gift, inheritance)', 'Capital gains'],
    ['50', '74', 'Depreciable assets', 'Capital gains'],
    ['50B', '77', 'Slump sale', 'Capital gains'],
    ['50C', '78', 'Stamp duty value as sale price (land, building)', 'Capital gains'],
    ['54', '82', 'Exemption: residential house sold and bought', 'Capital gains'],
    ['54B', '83', 'Exemption: agricultural land', 'Capital gains'],
    ['54D', '84', 'Exemption: compulsory acquisition', 'Capital gains'],
    ['54EC', '85', 'Exemption: specified bonds', 'Capital gains'],
    ['54F', '86', 'Exemption: any asset sold, house bought', 'Capital gains'],
    ['54GA', '88', 'Exemption: shifting to an SEZ', 'Capital gains'],
    ['55', '90', 'Cost of acquisition and improvement', 'Capital gains'],
    ['56', '92', 'Income from other sources (incl. gifts)', 'Other sources'],
    ['57', '93', 'Deductions from other sources', 'Other sources'],
    ['66', '101', 'Total income', 'Basics'],
    ['68', '102', 'Cash credits', 'Unexplained income'],
    ['69', '103', 'Unexplained investments', 'Unexplained income'],
    ['69A, 69B', '104', 'Unexplained money and undisclosed investments', 'Unexplained income'],
    ['69C', '105', 'Unexplained expenditure', 'Unexplained income'],
    ['69D', '106', 'Hundi borrowing or repayment', 'Unexplained income'],
    ['79', '119', 'Carry forward of losses after change in shareholding', 'Losses'],
    ['80C', '123', 'PPF, ELSS, life insurance, EPF, tuition fees, home-loan principal', 'Deductions'],
    ['80CCC', '123', 'Pension fund contribution', 'Deductions'],
    ['80CCD(1)', '123', 'Own NPS contribution (within the 80C limit)', 'Deductions'],
    ['80CCD(1B)', '124(3)', 'Extra ₹50,000 NPS deduction', 'Deductions'],
    ['80CCD(2)', '124(1), 124(2)', "Employer's NPS contribution", 'Deductions'],
    ['80CCH', '125', 'Agniveer Corpus Fund', 'Deductions'],
    ['80D', '126', 'Health insurance premium and check-ups', 'Deductions'],
    ['80DD', '127', 'Dependant with disability', 'Deductions'],
    ['80DDB', '128', 'Treatment of specified diseases', 'Deductions'],
    ['80E', '129', 'Education-loan interest', 'Deductions'],
    ['80EE', '130', 'Home-loan interest, first-time buyer', 'Deductions'],
    ['80EEA', '131', 'Home-loan interest, affordable housing', 'Deductions'],
    ['80EEB', '132', 'Electric vehicle loan interest', 'Deductions'],
    ['80G', '133', 'Donations', 'Deductions'],
    ['80GG', '134', 'Rent paid without HRA', 'Deductions'],
    ['80GGA', '135', 'Donations for research or rural development', 'Deductions'],
    ['80GGB', '136', 'Company donations to political parties', 'Deductions'],
    ['80GGC', '137', 'Individual donations to political parties', 'Deductions'],
    ['80-IAC', '140', 'Start-up tax holiday', 'Deductions'],
    ['80JJAA', '146', 'Additional employee cost', 'Deductions'],
    ['80P', '149', 'Co-operative societies', 'Deductions'],
    ['80RRB', '152', 'Patent royalty', 'Deductions'],
    ['80TTA', '153', 'Savings bank interest', 'Deductions'],
    ['80TTB', '153', 'Interest for senior citizens', 'Deductions'],
    ['80U', '154', 'Person with disability', 'Deductions'],
    ['87A', '156', 'Rebate for resident individuals', 'Rebate and relief'],
    ['89', '157', 'Relief on salary arrears', 'Rebate and relief'],
    ['90, 90A', '159', 'Double taxation relief under a treaty (DTAA)', 'Rebate and relief'],
    ['92', '161', 'Transfer pricing: arm\'s length price', 'Transfer pricing'],
    ['92A', '162', 'Associated enterprise', 'Transfer pricing'],
    ['92B', '163', 'International transaction', 'Transfer pricing'],
    ['92BA', '164', 'Specified domestic transaction', 'Transfer pricing'],
    ['92C', '165', 'Computing arm\'s length price', 'Transfer pricing'],
    ['92CB', '167', 'Safe harbour rules', 'Transfer pricing'],
    ['92CC', '168', 'Advance pricing agreement', 'Transfer pricing'],
    ['92D', '171', 'Transfer pricing documentation', 'Transfer pricing'],
    ['92E', '172', "Accountant's report (Form 3CEB)", 'Transfer pricing'],
    ['111A', '196', 'Short-term gains on listed equity (20%)', 'Tax rates'],
    ['112', '197', 'Long-term capital gains, other assets', 'Tax rates'],
    ['112A', '198', 'Long-term gains on listed equity (12.5%)', 'Tax rates'],
    ['115BAA', '200', 'Company tax at 22%', 'Tax rates'],
    ['115BAB', '201', 'New manufacturing company tax at 15%', 'Tax rates'],
    ['115BAC', '202', 'New tax regime for individuals', 'Tax rates'],
    ['115JB', '206', 'Minimum alternate tax (MAT)', 'Tax rates'],
    ['139A', '262', 'PAN', 'Returns'],
    ['139', '263', 'Return of income', 'Returns'],
    ['139(1)', '263(1)', 'Original return and due dates', 'Returns'],
    ['139(4)', '263(4)', 'Belated return', 'Returns'],
    ['139(5)', '263(5)', 'Revised return', 'Returns'],
    ['139(8A)', '263(6)', 'Updated return (ITR-U)', 'Returns'],
    ['139(9)', '263(7)', 'Defective return notice', 'Returns'],
    ['139B', '264', 'Tax return preparers', 'Returns'],
    ['140', '265', 'Who signs and verifies the return', 'Returns'],
    ['140A', '266', 'Self-assessment tax', 'Returns'],
    ['140B', '267', 'Tax on updated return', 'Returns'],
    ['142', '268', 'Inquiry before assessment', 'Assessment'],
    ['143(1)', '270', 'Intimation after processing the return', 'Assessment'],
    ['143(2)', '270', 'Scrutiny notice', 'Assessment'],
    ['143(3)', '270', 'Scrutiny assessment order', 'Assessment'],
    ['144', '271', 'Best judgment assessment', 'Assessment'],
    ['144B', '273', 'Faceless assessment', 'Assessment'],
    ['144C', '275', 'Dispute Resolution Panel', 'Assessment'],
    ['147', '279', 'Income escaping assessment', 'Assessment'],
    ['148', '280', 'Reassessment notice', 'Assessment'],
    ['148A', '281', 'Inquiry before reassessment notice', 'Assessment'],
    ['149', '282', 'Time limit for reassessment notice', 'Assessment'],
    ['151', '284', 'Sanction for reassessment', 'Assessment'],
    ['153', '286', 'Time limits for assessment', 'Assessment'],
    ['154', '287', 'Rectification of mistakes', 'Assessment'],
    ['156', '289', 'Notice of demand', 'Assessment'],
    ['192', '392', 'TDS on salary', 'TDS and TCS'],
    ['192A', '392', 'TDS on EPF withdrawal', 'TDS and TCS'],
    ['193', '393(1)', 'TDS on interest on securities', 'TDS and TCS'],
    ['194', '393(1)', 'TDS on dividends', 'TDS and TCS'],
    ['194A', '393(1)', 'TDS on other interest (FDs, loans)', 'TDS and TCS'],
    ['194B', '393(3)', 'TDS on lottery and game winnings', 'TDS and TCS'],
    ['194BA', '393(3)', 'TDS on online game winnings', 'TDS and TCS'],
    ['194C', '393(1)', 'TDS on contractor payments', 'TDS and TCS'],
    ['194D', '393(1)', 'TDS on insurance commission', 'TDS and TCS'],
    ['194DA', '393(1)', 'TDS on life insurance payouts', 'TDS and TCS'],
    ['194H', '393(1)', 'TDS on commission and brokerage', 'TDS and TCS'],
    ['194-I', '393(1)', 'TDS on rent', 'TDS and TCS'],
    ['194-IA', '393(1)', 'TDS on buying property (₹50 lakh and above)', 'TDS and TCS'],
    ['194-IB', '393(1)', 'TDS on rent paid by individuals and HUFs', 'TDS and TCS'],
    ['194-IC', '393(1)', 'TDS on joint development agreements', 'TDS and TCS'],
    ['194J', '393(1)', 'TDS on professional and technical fees', 'TDS and TCS'],
    ['194K', '393(1)', 'TDS on mutual fund income', 'TDS and TCS'],
    ['194LA', '393(1)', 'TDS on land acquisition compensation', 'TDS and TCS'],
    ['194M', '393(1)', 'TDS on payments by individuals and HUFs', 'TDS and TCS'],
    ['194N', '393(3)', 'TDS on large cash withdrawals', 'TDS and TCS'],
    ['194O', '393(1)', 'TDS by e-commerce operators', 'TDS and TCS'],
    ['194Q', '393(1)', 'TDS on purchase of goods', 'TDS and TCS'],
    ['194R', '393(1)', 'TDS on business perquisites', 'TDS and TCS'],
    ['194S', '393(1)', 'TDS on virtual digital assets (crypto)', 'TDS and TCS'],
    ['194T', '393(3)', "TDS on partners' salary, interest, commission", 'TDS and TCS'],
    ['195', '393(2)', 'TDS on payments to non-residents', 'TDS and TCS'],
    ['197', '395(1)', 'Lower or nil TDS certificate', 'TDS and TCS'],
    ['201', '398', 'Failure to deduct or pay TDS', 'TDS and TCS'],
    ['203', '395(4)', 'TDS certificate', 'TDS and TCS'],
    ['203A', '397(1)', 'TAN', 'TDS and TCS'],
    ['206AA', '397(2)', 'Higher TDS without PAN', 'TDS and TCS'],
    ['206C', '394', 'Tax collected at source (incl. foreign remittances)', 'TDS and TCS'],
    ['206CC', '397(2)', 'Higher TCS without PAN', 'TDS and TCS'],
    ['207', '403', 'Advance tax: liability', 'Advance tax'],
    ['208', '404', 'Advance tax: when payable (₹10,000 threshold)', 'Advance tax'],
    ['209', '405', 'Computing advance tax', 'Advance tax'],
    ['211', '408', 'Advance tax instalments and due dates', 'Advance tax'],
    ['234A', '423', 'Interest for late return', 'Interest and fees'],
    ['234B', '424', 'Interest for advance tax shortfall', 'Interest and fees'],
    ['234C', '425', 'Interest for deferring advance tax instalments', 'Interest and fees'],
    ['234D', '426', 'Interest on excess refund', 'Interest and fees'],
    ['234E', '427', 'Late fee for TDS and TCS statements', 'Interest and fees'],
    ['234F', '428', 'Late fee for filing the return', 'Interest and fees'],
    ['270A', '439', 'Penalty for under-reporting and misreporting', 'Penalties']
  ];
  var FORMS = [
    ['Form 16', 'Form 130', 'Salary TDS certificate'], ['Form 16A', 'Form 131', 'Non-salary TDS certificate'],
    ['Form 26AS', 'Form 168', 'Annual tax credit statement'], ['Form 24Q', 'Form 138', 'Salary TDS return'],
    ['Form 26Q', 'Form 140', 'TDS return, payments to residents'], ['Form 27Q', 'Form 144', 'TDS return, non-residents'],
    ['Form 27EQ', 'Form 143', 'TCS return'], ['Form 26QB/QC/QD/QE', 'Form 141', 'PAN-based TDS statements (property, rent, contracts, crypto)'],
    ['Form 15G/15H', 'Form 121', 'No-TDS declaration'], ['Form 13', 'Form 128', 'Lower TDS certificate application'],
    ['Form 15CA', 'Form 145', 'Foreign remittance declaration'], ['Form 15CB', 'Form 146', "Accountant's certificate for remittance"],
    ['Form 10F', 'Form 41', 'Treaty relief details for non-residents'], ['Form 67', 'Form 44', 'Foreign tax credit claim'],
    ['Form 3CA/3CB/3CD', 'Form 26', 'Tax audit report'], ['Form 3CEB', 'Form 48', 'Transfer pricing report'],
    ['Form 49A', 'Form 93', 'PAN application (Indian citizens)']
  ];
  var root = document.getElementById('secfinder');
  if (!root) return;
  var q = root.querySelector('#sf-q'), g = root.querySelector('#sf-g'), tb = root.querySelector('#sf-tb'), cnt = root.querySelector('#sf-n');
  var groups = [];
  D.forEach(function (r) { if (groups.indexOf(r[3]) < 0) groups.push(r[3]); });
  groups.forEach(function (x) { var o = document.createElement('option'); o.value = x; o.textContent = x; g.appendChild(o); });
  var fo = document.createElement('option'); fo.value = 'Forms'; fo.textContent = 'Forms'; g.appendChild(fo);
  var rows = D.concat(FORMS.map(function (f) { return [f[0], f[1], f[2], 'Forms']; }));
  function escH(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s).toLowerCase().replace(/[\s\-]/g, ''); }
  function hi(s, t) {
    if (!t) return escH(s);
    var i = s.toLowerCase().indexOf(t.toLowerCase());
    return i < 0 ? escH(s) : escH(s.slice(0, i)) + '<mark>' + escH(s.slice(i, i + t.length)) + '</mark>' + escH(s.slice(i + t.length));
  }
  function render() {
    var t = (q.value || '').trim(), nt = norm(t), grp = g.value, out = [], exact = [];
    rows.forEach(function (r) {
      if (grp && r[3] !== grp) return;
      if (!t) { out.push(r); return; }
      var o = norm(r[0]);
      var hit = o === nt || o.indexOf(nt) === 0 || r[0].split(/,\s*/).some(function (p) { return norm(p) === nt; }) || norm(r[1]).indexOf(nt) === 0 || r[2].toLowerCase().indexOf(t.toLowerCase()) >= 0;
      if (hit) (o === nt ? exact : out).push(r);
    });
    out = exact.concat(out);
    tb.innerHTML = out.map(function (r) {
      return '<tr><td><b>' + hi(r[0], t) + '</b></td><td><b>' + hi(r[1], t) + '</b></td><td>' + hi(r[2], t) + '</td><td>' + escH(r[3]) + '</td></tr>';
    }).join('') || '<tr><td colspan="4">No match. Try a different number or a word such as &ldquo;rent&rdquo;, or use the official utility linked above.</td></tr>';
    cnt.textContent = out.length + ' of ' + rows.length + ' rows';
  }
  q.addEventListener('input', render);
  g.addEventListener('change', render);
  var m = location.hash.match(/^#s=(.+)$/);
  if (m) q.value = decodeURIComponent(m[1]);
  render();
})();
