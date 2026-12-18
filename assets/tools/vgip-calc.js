/* Viksit Gujarat Industrial Policy 2026 subsidy calculator (#vgc).
   Used on /viksit-gujarat-industrial-policy-2026 and /gujarat-industrial-subsidies.
   Rates: MSME scheme GR of 25 Sep 2026 and large/mega/ultra-mega scheme GR of 8 Sep 2026.
   Taluka categories: Industries and Mines Department GR of 8 Sep 2026 (130 Category A, 138 Category B).
   Every figure is an estimate. Entitlement depends on the GRs and operational guidelines in force. */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  if (!$('vgc')) return;
  var T = [["Ahmedabad",["Dholera","Detroj-Rampura","Dhandhuka"],["Viramgam","Daskroi","Bavla","Dholka","Sanand","Mandal","Ahmedabad City"]],["Amreli",["Khambha","Dhari","Lilia","Savar Kundla","Babra","Kunkavav Vadia","Lathi"],["Jafrabad","Rajula","Bagasara","Amreli"]],["Anand",["Tarapur","Anklav","Sojitra"],["Anand","Umreth","Khambhat","Petlad","Borsad"]],["Arvalli",["Dhansura","Malpur"],["Meghraj","Bayad","Bhiloda","Modasa","Shamalaji (Bhiloda)","Sathamba (Bayad)"]],["Banas Kantha",["Amirgadh","Danta","Dhanera","Kankrej","Vadgam","Dantiwada","Hadad (Danta)","Ogad (Kankrej)"],["Deesa","Palanpur"]],["Bharuch",["Netrang"],["Bharuch","Jhagadia","Vagra","Ankleshwar","Hansot","Valia","Jambusar","Amod"]],["Bhavnagar",["Jesar","Umrala","Vallabhipur","Gariadhar","Palitana","Talaja","Ghogha"],["Bhavnagar","Mahuva","Sihor"]],["Botad",["Ranpur","Gadhada","Barwala","Botad"],[]],["Chhota Udepur",["Chhota Udepur","Kavant","Nasvadi","Sankheda","Bodeli","Jetpur Pavi","Kadval (Jetpur Pavi)"],[]],["Devbhumi Dwarka",["Kalyanpur","Bhanvad"],["Khambhalia","Okhamandal"]],["Dahod",["Dhanpur","Sanjeli","Limkheda","Dahod","Fatepura","Jhalod","Singvad","Garbada","Devgadbaria","Sukhasar (Fatepura)","Guru Govind Limbdi (Jhalod)"],[]],["Gandhinagar",[],["Kalol","Dehgam","Gandhinagar","Mansa"]],["Gir Somnath",["Gir Gadhada","Talala"],["Una","Kodinar","Sutrapada","Veraval"]],["Jamnagar",["Jodiya"],["Lalpur","Jamnagar","Jamjodhpur","Kalavad","Dhrol"]],["Junagadh",["Bhesan","Mendarda"],["Junagadh","Junagadh City","Visavadar","Malia Hatina","Mangrol","Vanthali","Manavadar","Keshod"]],["Kachchh",["Rapar","Nakhatrana","Lakhpat","Mandvi"],["Mundra","Anjar","Gandhidham","Abdasa","Bhachau","Bhuj"]],["Kheda",["Galteshwar","Matar","Vaso","Mahudha"],["Kheda","Nadiad","Mehmedabad","Kathlal","Thasra","Kapadvanj","Fagvel (Kathlal and Kapadvanj)"]],["Mehsana",["Satlasana","Jotana","Kheralu","Becharaji","Vadnagar"],["Kadi","Mehsana","Unjha","Vijapur","Visnagar"]],["Mahisagar",["Khanpur","Kadana","Virpur"],["Lunawada","Balasinor","Santrampur","Godhar (Santrampur, Shehra)","Kothamba (Lunawada)"]],["Morbi",["Maliya"],["Wankaner","Morbi","Tankara","Halvad"]],["Narmada",["Garudeshwar","Dediapada","Tilakwada","Sagbara","Chikda (Dediapada)"],["Nandod"]],["Navsari",["Khergam"],["Navsari","Bansda","Chikhli","Jalalpore","Gandevi"]],["Panch Mahals",["Ghoghamba","Morwa (Hadaf)","Jambughoda","Shehera"],["Halol","Kalol","Godhra"]],["Patan",["Sarasvati","Santalpur","Shankheshwar","Sami","Radhanpur","Harij"],["Sidhpur","Chanasma","Patan"]],["Porbandar",["Kutiyana"],["Porbandar","Ranavav"]],["Rajkot",["Vinchhiya","Jamkandorna"],["Paddhari","Lodhika","Rajkot","Kotda Sangani","Jasdan","Upleta","Dhoraji","Jetpur","Gondal"]],["Sabar Kantha",["Poshina","Vijaynagar","Khedbrahma"],["Talod","Vadali","Idar","Prantij","Himatnagar"]],["Surat",["Umarpada","Mahuva","Ambika (Mahuva)"],["Mangrol","Kamrej","Palsana","Chorasi","Olpad","Surat City","Mandvi","Bardoli","Areth (Mandvi)"]],["Surendranagar",["Lakhtar","Chuda","Muli","Sayla","Limbdi","Dasada","Chotila"],["Wadhwan","Thangadh","Dhrangadhra"]],["Tapi",["Kukarmunda","Uchchhal","Nizar","Dolvan","Songadh","Ukai (Songadh)"],["Vyara","Valod"]],["The Dangs",["Subir","Waghai","Aahva"],[]],["Vadodara",["Sinor","Desar"],["Vaghodia","Karjan","Padra","Savli","Vadodara","Dabhoi"]],["Valsad",["Kaprada","Dharampur","Nanapodha (Kaprada, Vapi, Pardi)"],["Valsad","Pardi","Vapi","Umbergaon"]],["Vav-Tharad",["Lakhani","Suigam","Vav","Tharad","Deodar","Dharnidhar (Vav)","Rah (Tharad)"],["Bhabhar"]]];
  var CR = 1e7;
  function money(x) {
    x = Math.max(0, Math.round(x));
    if (x >= CR) return '₹' + (x / CR).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' crore';
    if (x >= 1e5) return '₹' + (x / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh';
    return '₹' + x.toLocaleString('en-IN');
  }
  function pct(x) { return (Math.round(x * 1000) / 10).toString() + '%'; }
  function num(id) { var v = parseFloat($(id).value); return isNaN(v) || v < 0 ? 0 : v; }

  // Rate cards. [Category A, Category B]. cap = capital subsidy, int/pow = cumulative caps,
  // all = overall ceiling (all % of eFCI). yrs = capital disbursement years. ann = absolute annual cap (₹ crore).
  var R = {
    msme_gen:   { cap: [.35, .25], int: [.10, .10], pow: [.25, .25], all: [.45, .35], yrs: 5 },
    msme_sel:   { cap: [.35, .30], int: [.20, .20], pow: [.20, .20], all: [.50, .45], yrs: 5 },
    large_gen:  { cap: [.15, .10], int: [.15, .10], pow: [.15, .10], all: [.20, .15], yrs: 10, ann: 150, epf: 10 },
    large_thr:  { cap: [.25, .15], int: [.20, .15], pow: [.20, .15], all: [.35, .25], yrs: 8,  ann: 300, epf: 8 },
    large_sel:  { cap: [.35, .30], int: [.20, .20], pow: [.20, .20], all: [.50, .45], yrs: 8,  ann: 300, epf: 8 },
    mega_thr:   { cap: [.25, .20], int: [.25, .20], pow: [.25, .20], all: [.35, .30], yrs: 10, ann: 750, epf: 10 },
    mega_sel:   { cap: [.35, .30], int: [.20, .20], pow: [.20, .20], all: [.50, .45], yrs: 10, ann: 750, epf: 10 },
    ultra_thr:  { cap: [.30, .25], int: [.25, .20], pow: [.25, .20], all: [.40, .35], yrs: 12, ann: 1250, epf: 10 },
    ultra_sel:  { cap: [.35, .30], int: [.20, .20], pow: [.20, .20], all: [.50, .45], yrs: 12, ann: 1250, epf: 10 }
  };
  // MSME per-year ceilings, % of eFCI, no carry-forward. [A, B]
  var YC = {
    gen: { sm: [.09, .07], micro1: [.37, .27], micro: [.02, .02] },
    sel: { sm: [.10, .09], micro1: [.38, .33], micro: [.03, .03] }
  };
  var NAMES = { micro: 'Micro enterprise', small: 'Small enterprise', medium: 'Medium enterprise', large: 'Large unit', mega: 'Mega unit', ultra: 'Ultra-mega unit' };

  // District and taluka pickers
  var dist = $('vg-dist'), tal = $('vg-tal'), catSel = $('vg-cat');
  T.forEach(function (r, i) { var o = d.createElement('option'); o.value = i; o.textContent = r[0]; dist.appendChild(o); });
  function fillTalukas() {
    tal.innerHTML = '';
    var r = T[dist.value]; if (!r) return;
    var list = [];
    r[1].forEach(function (t) { list.push([t, 'A']); });
    r[2].forEach(function (t) { list.push([t, 'B']); });
    list.sort(function (a, b) { return a[0].localeCompare(b[0]); });
    list.forEach(function (t) { var o = d.createElement('option'); o.value = t[1]; o.textContent = t[0]; tal.appendChild(o); });
  }
  function talukaToCat() {
    if (tal.value) catSel.value = tal.value;
    var o = tal.options[tal.selectedIndex];
    $('vg-talnote').textContent = o ? o.textContent + ' (' + T[dist.value][0] + ' district) is a Category ' + tal.value + ' taluka.' : '';
  }
  dist.addEventListener('change', function () { fillTalukas(); talukaToCat(); calc(); });
  tal.addEventListener('change', function () { talukaToCat(); calc(); });
  // Default: Rajkot, Rajkot taluka
  T.forEach(function (r, i) { if (r[0] === 'Rajkot') dist.value = i; });
  fillTalukas();
  for (var k = 0; k < tal.options.length; k++) if (tal.options[k].textContent === 'Rajkot') tal.selectedIndex = k;
  talukaToCat();

  function classify(pm, inv, emp, sector) {
    var c = { size: pm <= 2.5 ? 'micro' : pm <= 25 ? 'small' : pm <= 125 ? 'medium' : 'large', notes: [] };
    if (c.size !== 'large') { c.key = sector === 'sel' ? 'msme_sel' : 'msme_gen'; return c; }
    var thrust = sector !== 'gen';
    if (inv >= 1000) {
      if (!thrust) c.notes.push('Mega and ultra-mega status is only for units in thrust sectors, so this project is treated as a large unit in the general sector.');
      else {
        var needU = 3000 + 500 * Math.floor(Math.max(0, inv - 10000) / 5000);
        var needM = 250 + 50 * Math.floor(Math.max(0, inv - 1000) / 200);
        if (inv >= 10000 && emp >= needU) c.size = 'ultra';
        else if (emp >= needM) {
          c.size = 'mega';
          if (inv >= 10000) c.notes.push('Ultra-mega status at this investment needs at least ' + needU.toLocaleString('en-IN') + ' employees. With ' + emp.toLocaleString('en-IN') + ' the unit is treated as mega.');
        } else c.notes.push('Mega status at this investment needs at least ' + needM.toLocaleString('en-IN') + ' employees (250, plus 50 for every further ₹200 crore). With ' + emp.toLocaleString('en-IN') + ' the unit is treated as a large unit.');
      }
    }
    var sfx = sector === 'sel' ? '_sel' : sector === 'thr' ? '_thr' : '_gen';
    if (c.size === 'large') c.key = 'large' + sfx;
    else c.key = c.size + (sector === 'sel' ? '_sel' : '_thr');
    return c;
  }

  // Interest on a term loan with equal principal repayments, year by year (₹).
  function interestByYear(loan, rate, years, n) {
    var out = [], bal = loan, pr = years > 0 ? loan / years : loan;
    for (var y = 0; y < n; y++) {
      var open = bal, close = Math.max(0, bal - pr);
      out.push((open + close) / 2 * rate);
      bal = close;
    }
    return out;
  }

  function run(cat) {
    var ci = cat === 'A' ? 0 : 1;
    var pm = num('vg-pm'), bld = num('vg-bld'), oth = num('vg-oth');
    var sector = $('vg-sector').value, emp = num('vg-emp');
    var othCap = Math.min(oth, pm * 0.10);
    var efci = (pm + bld + othCap) * CR;
    var inv = pm + bld + num('vg-land') + oth;
    var c = classify(pm, inv, emp, sector);
    if (oth > othCap) c.notes.push('Technology, design and patent costs count only up to 10% of plant and machinery, so ' + money((oth - othCap) * CR) + ' is left out of eFCI.');
    var r = R[c.key], msme = c.key.indexOf('msme') === 0;
    var loan = num('vg-loan') * CR, lr = num('vg-rate') / 100, rep = num('vg-rep') || 7;
    var extra = msme && $('vg-special').checked ? 0.01 : 0;
    var subRate = Math.max(0, Math.min(0.07 + extra, lr - 0.02));
    var span = 5;
    var intY = interestByYear(loan, subRate, rep, span);
    var powY = num('vg-kwh') * 1e5 * (ci === 0 ? 2 : 1);
    var years = msme ? 5 : r.yrs, capT = r.cap[ci] * efci, rows = [];
    // Capital subsidy is reserved first; interest and power fill the rest of the overall ceiling.
    var intLeft = r.int[ci] * efci, powLeft = r.pow[ci] * efci, allLeft = r.all[ci] * efci, ipLeft = Math.max(0, allLeft - capT);
    var tot = { cap: 0, int: 0, pow: 0 };
    for (var y = 1; y <= years; y++) {
      var cap = msme && c.size === 'micro' ? (y === 1 ? capT : 0) : capT / years;
      var i = y <= span ? Math.min(intY[y - 1], intLeft) : 0;
      var p = y <= span ? Math.min(powY, powLeft) : 0;
      var yc = Infinity;
      if (msme) { var t = YC[sector === 'sel' ? 'sel' : 'gen']; yc = (c.size === 'micro' ? (y === 1 ? t.micro1 : t.micro) : t.sm)[ci] * efci; }
      else yc = r.ann * CR;
      yc = Math.min(yc, allLeft);
      cap = Math.min(cap, yc); i = Math.min(i, yc - cap, ipLeft); p = Math.min(p, yc - cap - i, ipLeft - i);
      intLeft -= i; powLeft -= p; ipLeft -= i + p; allLeft -= cap + i + p;
      tot.cap += cap; tot.int += i; tot.pow += p;
      rows.push([y, cap, i, p]);
    }
    var head = Math.max(0, r.all[ci] * efci - capT);
    if (head > 0 && tot.int + tot.pow >= head - 1) c.notes.push('Interest and power support reach the overall ceiling, so a lower loan or power bill would not reduce your subsidy.');
    var epfYears = msme ? 5 : r.epf;
    var epf = (num('vg-m') * 1800 + num('vg-f') * 2500 + num('vg-d') * 3000) * 12 * epfYears;
    var stamp = (sector === 'sel' || c.size === 'ultra') ? num('vg-stamp') * 1e5 : 0;
    if (num('vg-stamp') > 0 && !stamp) c.notes.push('Stamp duty reimbursement is for the five selected thrust sectors and ultra-mega units, so it is left out here.');
    if (lr > 0 && lr - 0.02 < 0.07 + extra) c.notes.push('The unit must bear at least 2% interest itself, so the subsidy is ' + pct(subRate) + ' a year, not ' + pct(0.07 + extra) + '.');
    if (msme && sector === 'thr') c.notes.push('For MSMEs the higher thrust rates apply only to the five selected thrust sectors, so general MSME rates are used.');
    if (extra) c.notes.push('Includes the extra 1% interest subsidy for women, first-generation entrepreneurs and registered manufacturing startups.');
    return { c: c, r: r, ci: ci, efci: efci, rows: rows, tot: tot, epf: epf, epfYears: epfYears, stamp: stamp, years: years, msme: msme };
  }

  function calc() {
    var cat = catSel.value, x = run(cat), y = run(cat === 'A' ? 'B' : 'A');
    var core = x.tot.cap + x.tot.int + x.tot.pow, total = core + x.epf + x.stamp;
    var lbl = NAMES[x.c.size] + (x.c.key.indexOf('_sel') > 0 ? ', selected thrust sector' : x.c.key.indexOf('_thr') > 0 ? ', thrust sector' : x.msme ? '' : ', general sector');
    $('vg-o-class').textContent = lbl + ' · Category ' + cat;
    $('vg-o-efci').textContent = money(x.efci);
    $('vg-o-ceil').textContent = pct(x.r.all[x.ci]) + ' = ' + money(x.r.all[x.ci] * x.efci);
    $('vg-o-core').textContent = money(core);
    $('vg-o-epf').textContent = money(x.epf);
    $('vg-o-total').textContent = money(total);
    var h = '<div class="tblwrap"><table class="tbl"><thead><tr><th>Year</th><th>Capital subsidy</th><th>Interest subsidy</th><th>Power tariff</th><th>Total</th></tr></thead><tbody>';
    x.rows.forEach(function (r) { h += '<tr><td>' + r[0] + '</td><td>' + money(r[1]) + '</td><td>' + money(r[2]) + '</td><td>' + money(r[3]) + '</td><td><b>' + money(r[1] + r[2] + r[3]) + '</b></td></tr>'; });
    h += '<tr><td><b>Total</b></td><td><b>' + money(x.tot.cap) + '</b></td><td><b>' + money(x.tot.int) + '</b></td><td><b>' + money(x.tot.pow) + '</b></td><td><b>' + money(core) + '</b></td></tr></tbody></table></div>';
    $('vg-years').innerHTML = h;
    var n = x.c.notes.slice();
    var other = y.tot.cap + y.tot.int + y.tot.pow;
    if (cat === 'B' && other > core) n.push('The same project in a Category A taluka could get about ' + money(other - core) + ' more.');
    if (x.stamp) n.push('Includes ' + money(x.stamp) + ' of stamp duty and registration fee reimbursed.');
    n.push('EPF reimbursement is the maximum for ' + x.epfYears + ' years at ₹1,800, ₹2,500 and ₹3,000 a month per new employee; the actual figure is the lower of that and 12% of wages.');
    n.push('Interest and power support are modelled for the first five years. Electricity duty is fully exempt on top of these figures.');
    $('vg-notes').innerHTML = n.map(function (s) { return '<li>' + s + '</li>'; }).join('');
    $('vg-verdict').innerHTML = '<b>About ' + money(total) + ' in estimated support</b>' + lbl + ' in a Category ' + cat + ' taluka, on eligible fixed capital investment of ' + money(x.efci) + '.';
  }
  Array.prototype.forEach.call($('vgc').querySelectorAll('input,select'), function (el) {
    if (el === dist || el === tal) return;
    el.addEventListener('input', calc); el.addEventListener('change', calc);
  });
  catSel.addEventListener('change', function () { $('vg-talnote').textContent = 'Category set by hand. Pick a taluka above to look it up.'; });
  calc();
})();
