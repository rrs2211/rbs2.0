/* Gujarat Tourism Policy 2026-2030 subsidy calculator (/gujarat-tourism-subsidy-calculator).
   Every rate, minimum and cap is from the policy itself: GR IMD/WRT/e-file/9/2026/2061/S of 28 December 2026.
   Clause numbers are beside each figure. Do not add a figure the GR does not contain. All amounts in rupees. */
(function (root) {
  'use strict';
  var L = 1e5, CR = 1e7;

  // kind: cap = unit with capital investment, veh = per vessel or caravan, spend = single spend, others have their own rule.
  // sub 'slab' = 25% up to 200 crore + 10% above (cl. 12.1 A and C). Otherwise 25% up to `cap`.
  // tr = tranche schedule names this unit (cl. 15.1, 15.2). kh = design know-how head allowed (cl. 10.1 e). lease = cl. 12.2.
  var UNITS = {
    hotel:     { g: 'Stay', n: 'Hotel or resort', kind: 'cap', sub: 'slab', min: 50 * L, rooms: [10], tr: 1, lease: 1 },
    apt:       { g: 'Stay', n: 'Apartment hotel or motel', kind: 'cap', sub: 'slab', min: 50 * L, rooms: [10], tr: 1 },
    wellness:  { g: 'Stay', n: 'Wellness resort', kind: 'cap', sub: 'slab', req: 'NABH accreditation before you claim', tr: 1 },
    tented:    { g: 'Stay', n: 'Tented, container or pre-engineered stay', kind: 'cap', sub: 'slab', rooms: [10], tr: 1 },
    bhunga:    { g: 'Stay', n: 'Bhunga, cottage or log hut stay', kind: 'cap', sub: 'slab', rooms: [10] },
    houseboat: { g: 'Stay', n: 'Houseboat', kind: 'cap', sub: 'slab', req: 'a double bedroom, washroom, kitchen and dining area, and at least 6 months of operation each year', tr: 1 },
    homestay:  { g: 'Stay', n: 'Homestay (1 to 9 rooms)', kind: 'home' },

    convention: { g: 'Attractions, venues and training', n: 'Convention centre', kind: 'cap', sub: 'slab', req: 'a hall with 2,500 seats, and parking for 250 cars and 10 buses', tr: 1, lease: 1 },
    water:     { g: 'Attractions, venues and training', n: 'Water park', kind: 'cap', sub: 'slab', req: '5 water rides, a 10-acre plot and capacity for 100 sliders at a time', tr: 1, kh: 1 },
    theme:     { g: 'Attractions, venues and training', n: 'Theme park or amusement park', kind: 'cap', sub: 'slab', min: 100 * CR, tr: 1, kh: 1, lease: 1 },
    itd:       { g: 'Attractions, venues and training', n: 'Integrated tourism destination theme park', kind: 'cap', sub: 'slab', min: 150 * CR, req: 'a theme or amusement park plus at least two other eligible tourism units, on one contiguous site', tr: 1, kh: 1, lease: 1 },
    institute: { g: 'Attractions, venues and training', n: 'Tourism and hospitality training institute', kind: 'cap', sub: 'slab', req: 'recognition by the Central or State Government', tr: 1 },

    hhotel:    { g: 'Heritage buildings (before 1 January 1950)', n: 'Heritage hotel', kind: 'cap', sub: 'slab', rooms: [5], tr: 1, her: 1 },
    boutique:  { g: 'Heritage buildings (before 1 January 1950)', n: 'Heritage boutique stay', kind: 'cap', sub: 'slab', rooms: [2, 4], her: 1 },
    museum:    { g: 'Heritage buildings (before 1 January 1950)', n: 'Heritage museum', kind: 'cap', sub: 'slab', req: 'a dedicated display area of 5,000 sq ft', her: 1 },
    interp:    { g: 'Heritage buildings (before 1 January 1950)', n: 'Interpretation centre', kind: 'cap', sub: 'slab', req: 'a functional interpretative area of 5,000 sq ft', her: 1 },
    hconv:     { g: 'Heritage buildings (before 1 January 1950)', n: 'Heritage convention centre', kind: 'cap', sub: 'slab', req: 'usable assembly space of 1,500 sq ft', her: 1 },
    gallery:   { g: 'Heritage buildings (before 1 January 1950)', n: 'Art gallery', kind: 'cap', cap: 3 * CR, min: 10 * L, req: 'a display area of 1,500 sq ft', her: 1 },
    craft:     { g: 'Heritage buildings (before 1 January 1950)', n: 'Art and craft centre', kind: 'cap', cap: 3 * CR, min: 10 * L, req: 'an area of 1,000 sq ft', her: 1 },
    light:     { g: 'Heritage buildings (before 1 January 1950)', n: 'Light and sound show', kind: 'cap', cap: 3 * CR, min: 50 * L, her: 1 },
    cafe:      { g: 'Heritage buildings (before 1 January 1950)', n: 'Heritage cafe or restaurant', kind: 'cap', cap: 3 * CR, min: 10 * L, req: 'an area of 500 sq ft', her: 1 },

    waynh:     { g: 'Highway stops and caravans', n: 'Wayside amenity on a national or state highway', kind: 'cap', cap: 2 * CR, min: 50 * L, land: 0.75, req: 'every mandatory facility: food court or restaurant, car and bus parking, drinking water, toilets, baby care room, first aid, Wi-Fi and information kiosk, emergency supplies, landscaping and EV charging' },
    waymdr:    { g: 'Highway stops and caravans', n: 'Wayside amenity on a major or other district road', kind: 'cap', cap: 1 * CR, min: 25 * L, land: 0.25, req: 'every mandatory facility: food court or restaurant, car and bus parking, drinking water, toilets, baby care room, first aid, Wi-Fi and information kiosk, emergency supplies, landscaping and EV charging' },
    cpark:     { g: 'Highway stops and caravans', n: 'Caravan park or camping site', kind: 'cap', cap: 2 * CR, min: 30 * L, req: 'at least 3 bays of 7.5 m × 5 m, 5% open space, 24×7 operations, security, utilities, toilets, food and waste management' },
    caravan:   { g: 'Highway stops and caravans', n: 'Caravan or campervan', kind: 'veh', cap: 20 * L, lim: { std: 5, spl: 7 }, word: 'caravan', req: 'a new, unused vehicle with a chassis under 2 years old at first registration, sleeping space for 2, kitchenette, restroom, AC, power backup and GPS, registered in Gujarat as a motor caravan' },

    cruise:    { g: 'Water and adventure', n: 'Cruise (20 or more passengers)', kind: 'veh', cap: 5 * CR, lim: { std: 3 }, word: 'vessel', req: 'capacity for at least 20 passengers plus crew, new and unused at first registration, and registered, surveyed and licensed' },
    boat:      { g: 'Water and adventure', n: 'Boat (8 or more passengers)', kind: 'veh', cap: 15 * L, lim: { ind: 3, ent: 10 }, word: 'boat', req: 'capacity for at least 8 passengers plus crew, new and unused at first registration, and registered, surveyed and licensed' },
    adventure: { g: 'Water and adventure', n: 'Adventure tourism equipment', kind: 'spend', cap: 3 * CR, min: 35 * L, tr: 1, req: 'recognition as an adventure tour operator by the Ministry of Tourism or the Commissionerate of Tourism' },

    filmcity:  { g: 'Film', n: 'Film city', kind: 'cap', cap: 50 * CR, min: 10 * CR, tr: 1, lease: 1 },
    studio:    { g: 'Film', n: 'Film or TV production studio', kind: 'cap', cap: 10 * CR, min: 5 * CR, req: 'one or more sound stages of at least 5,000 sq ft each', tr: 1 },
    filminst:  { g: 'Film', n: 'Film training institute', kind: 'cap', cap: 10 * CR, min: 10 * CR, req: 'recognition or affiliation by the competent authority', tr: 1 },
    post:      { g: 'Film', n: 'Post-production facility', kind: 'cap', cap: 10 * CR, min: 5 * CR, tr: 1 },
    feature:   { g: 'Film', n: 'Feature film', kind: 'spend', film: 1, cap: 5 * CR, min: 1 * CR, req: 'a running time of at least 70 minutes, CBFC certification, and Gujarat shown as a filming location or cultural destination' },
    brand:     { g: 'Film', n: 'Brand affiliated film (promotes Gujarat Tourism)', kind: 'spend', film: 1, cap: 5 * CR, min: 50 * L, req: 'a storyline or visuals promoting Gujarat Tourism, the state\'s culture and heritage, or named destinations' },
    series:    { g: 'Film', n: 'Web series, TV serial, OTT, short film, documentary or music video', kind: 'spend', film: 1, cap: 5 * CR, min: 20 * L, req: 'the format rules: for example, a web series needs 3 episodes of 20 minutes, a music video runs 3 to 10 minutes, and a documentary runs 30 minutes with its subject approved in advance' },

    mice:      { g: 'Events', n: 'Conference, exhibition or trade show (MICE)', kind: 'mice', req: 'national or international participation, prior approval, and registration at least 30 days before the event' },
    concert:   { g: 'Events', n: 'Concert, music or film festival, e-sports, animation or VFX event', kind: 'orange', req: 'prior approval, and registration at least 30 days before the event' },

    expo:      { g: 'Smaller grants', n: 'Stall at a travel exhibition', kind: 'expo', req: 'registration with the Commissionerate of Tourism' },
    training:  { g: 'Smaller grants', n: 'Staff training', kind: 'train', req: 'a short-term course recognised in the hospitality and tourism sector' },
    research:  { g: 'Smaller grants', n: 'Market research', kind: 'research', req: 'a recognised tour operator, hotel or trade association or chamber of commerce as applicant, with the subject approved in advance' }
  };
  // cl. 12.3 A, highest tier first
  var MICE = [
    { n: 'Mega', days: 4, rent: 1.5 * CR, del: 5000, area: 8000, exh: 400, r: 0.25, cap: 1 * CR },
    { n: 'Large', days: 3, rent: 1 * CR, del: 3000, area: 5000, exh: 250, r: 0.20, cap: 50 * L },
    { n: 'Medium', days: 2, rent: 75 * L, del: 2000, area: 3500, exh: 150, r: 0.15, cap: 20 * L }
  ];
  // cl. 12.8
  var EXPO = {
    guj:  { n: 'National or international exhibition in Gujarat', r: 0.50, cap: 1 * L, ev: 2 },
    nat:  { n: 'National exhibition outside Gujarat', r: 0.75, cap: 3 * L, ev: 1 },
    intl: { n: 'International exhibition in India, outside Gujarat', r: 0.75, cap: 5 * L, ev: 1 },
    abr:  { n: 'International exhibition outside India', r: 0.75, cap: 10 * L, ev: 1 },
    shg:  { n: 'Registered self-help group, board or tourism cooperative', r: 1, cap: 1 * L, ev: 2 }
  };
  var TRANCHES = [0.4, 0.3, 0.2, 0.1]; // cl. 15.1, 15.2

  function money(x) {
    x = Math.round(x);
    var s = x < 0 ? '-' : ''; x = Math.abs(x);
    var f = function (v) { return v.toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
    if (x >= CR) return s + '₹' + f(x / CR) + ' crore';
    if (x >= L) return s + '₹' + f(x / L) + ' lakh';
    return s + '₹' + x.toLocaleString('en-IN');
  }
  function capSubsidy(u, inv) {
    if (u.sub === 'slab') return 0.25 * Math.min(inv, 200 * CR) + 0.10 * Math.max(0, inv - 200 * CR);
    return Math.min(0.25 * inv, u.cap);
  }
  function slabWork(u, inv) {
    if (u.sub === 'slab') return inv > 200 * CR ? '25% of the first ₹200 crore, plus 10% of ' + money(inv - 200 * CR) : '25% of ' + money(inv);
    return '25% of ' + money(inv) + (0.25 * inv > u.cap ? ', capped at ' + money(u.cap) : '');
  }

  /* i: raw inputs in rupees and counts. Returns status (empty, no, case, ok), reasons, notes, rows, total, tranche. */
  function compute(i) {
    var u = UNITS[i.type], k = u.kind;
    var o = { status: 'ok', reasons: [], notes: [], rows: [], total: 0, tranche: 0, basis: 0, basisName: '', unit: u };
    function n(key) { var v = +i[key]; return isFinite(v) && v > 0 ? v : 0; }
    function no(t) { o.status = 'no'; o.reasons.push(t); }
    function row(name, work, amt) { if (amt) { o.rows.push({ n: name, w: work, a: amt }); o.total += amt; } }
    function finish() { if (o.status === 'no') { o.rows = []; o.total = 0; o.tranche = 0; } return o; }
    var isCap = k === 'cap', timed = isCap || k === 'veh' || i.type === 'adventure';

    // What the user must fill in before there is anything to say
    var need = { cap: n('civil') + n('plant') + n('elec') + n('infra'), veh: i.type === 'caravan' && i.slot === 'next' ? n('mvtax') : n('cost'), spend: n('spend'),
      mice: n('rent'), orange: n('revenue'), expo: n('stall'), train: n('tcost') * (n('tgen') + n('tspl')), research: n('rcost'), home: n('hrooms') }[k];
    if (!need || (k === 'veh' && !n('count'))) { o.status = 'empty'; return o; }

    if (u.req && !i.meets) no('The policy requires ' + u.req + '. Tick the box if your project meets this.');

    // Operative and pipeline period (cl. 4, 5.33, 11)
    if (timed) {
      if (i.cod === 'before') no('Units that started commercial operations before 1 January 2026 are existing units. Only a qualifying expansion of them is covered.');
      if (i.cod === 'after') no('Commercial operations must start by 31 December 2031 at the latest.');
      if (i.cod === 'pipe') {
        if (!i.intim) no('A unit that starts operations in 2031 must take its first effective step by 31 December 2030 and file an Intimation of Investment on the Investor Facilitation Portal by that date.');
        else o.notes.push('For a 2031 start, the Intimation of Investment must be filed by 31 December 2030 with proof of the effective step.');
      }
    }

    if (isCap) {
      var base = need, kh = u.kh ? n('know') : 0, khMax = base * 3 / 97; // know-how up to 3% of the eligible investment it forms part of
      var khOk = Math.min(kh, khMax), inv = base + khOk;
      o.basis = inv; o.basisName = 'Eligible capital investment';
      if (kh > khOk) o.notes.push('Design know-how, technology transfer and patents count up to 3% of eligible capital investment, so ' + money(kh - khOk) + ' is left out.');
      if (u.min && inv < u.min) no('The minimum investment is ' + money(u.min) + '. Yours is ' + money(inv) + '.');
      if (u.rooms) {
        var rm = n('rooms');
        if (rm < u.rooms[0]) no('At least ' + u.rooms[0] + ' rooms are needed' + (rm ? '. You entered ' + rm + '.' : '. Enter the number of rooms.'));
        if (u.rooms[1] && rm > u.rooms[1]) no('A boutique stay has 2 to 4 rooms. With 5 or more rooms, choose heritage hotel.');
      }
      if (u.land && n('land') < u.land && o.status !== 'no') {
        o.status = 'case';
        o.reasons.push('The land is below the minimum of ' + u.land + ' hectare. You can still apply, but the State Level Empowered Committee decides case by case, and you need its approval first.');
      }
      if (i.kindp === 'exp') {
        var b = n('capb'), a = n('capa');
        if (!b || !a) no('Enter the capacity before and after the expansion.');
        else if ((a - b) / b <= 0.5) no('An expansion must increase capacity by more than 50%. Yours increases it by ' + (Math.round((a - b) / b * 1000) / 10) + '%.');
        o.notes.push('Only the investment in the expansion counts, and only one expansion per unit is allowed in the policy period.');
      }
      if (i.kindp === 'constr') {
        if (!i.intim && i.cod !== 'pipe') no('A project under construction on 1 January 2026 must file an Intimation of Investment within 365 days of the policy, that is by 28 December 2027, and must not have taken any incentive under an earlier state tourism policy.');
        o.notes.push('For a project under construction on 1 January 2026, only spending on or after that date counts. Leave out anything spent earlier.');
      }
      if (o.status === 'no') return finish();

      var s = capSubsidy(u, inv);
      row('Capital subsidy', slabWork(u, inv), s);
      o.tranche = s;
      if (!u.tr) o.notes.push('The four-year payment schedule in the policy names most units but not this one. We show the same schedule; confirm it with the Commissionerate of Tourism.');
      if (i.type === 'houseboat') o.notes.push('Houseboats are also listed as tourism boats, which are capped at ₹15 lakh each. Ask for your category in writing before you order.');
      if (u.land) o.notes.push('A petrol pump adding a wayside amenity needs the full land area on top of the pump, and prior approval. The pump itself does not count.');
      var isNew = i.kindp !== 'exp';
      if (n('stamp')) {
        if (isNew) row('Stamp duty and registration fee', '100%, first land transaction only', n('stamp'));
        else o.notes.push('Stamp duty reimbursement is for new units, so it is left out for an expansion.');
      }
      if (n('duty')) {
        if (!isNew) o.notes.push('Electricity duty reimbursement is for new units, so it is left out for an expansion.');
        else if (i.cod === 'pipe') o.notes.push('Electricity duty reimbursement is only for units that start operations by 31 December 2030, so it is left out.');
        else row('Electricity duty', '100% for 5 years, at ' + money(n('duty')) + ' a year', 5 * n('duty'));
      }
      if (u.her && n('conv')) row('Heritage building use conversion charges', '100%, residential to commercial use, first transaction only', n('conv'));
      cert();
      if (u.her && !isNew) o.notes.push('The policy defines an existing heritage unit as one in commercial operation for at least three years before the application.');
      if (u.lease && inv >= 250 * CR) {
        var acres = Math.min(100, 30 + Math.floor((inv - 250 * CR) / (20 * CR)));
        o.notes.push('At this size you can also apply for up to ' + acres + ' acres of government land on lease for 35 + 15 years at 6% of the prevailing jantri rate, with prior approval. Its market value cannot exceed 50% of eligible capital investment (' + money(inv / 2) + ').');
      }
      limit(inv);
    } else if (k === 'veh') {
      var c = Math.floor(n('count')), lim = i.type === 'boat' ? u.lim[i.owner] : i.type === 'caravan' ? u.lim[i.cgroup] : u.lim.std, q = Math.min(c, lim);
      if (o.status === 'no') return finish();
      if (c > lim) o.notes.push('Support is limited to ' + lim + ' ' + u.word + 's per applicant, so ' + (c - lim) + ' of yours are left out.');
      if (i.type === 'caravan' && i.slot === 'next') {
        row('Motor vehicle tax', '100% reimbursement for ' + q + (q > 1 ? ' caravans' : ' caravan'), n('mvtax') * q);
        if (n('cost')) limit(n('cost') * q);
      } else {
        var one = Math.min(0.25 * n('cost'), u.cap);
        o.basis = n('cost') * q; o.basisName = 'Eligible cost counted';
        row('Capital subsidy', q + ' × ' + (0.25 * n('cost') > u.cap ? money(u.cap) + ' (the cap per ' + u.word + ')' : '25% of ' + money(n('cost'))), one * q);
        o.tranche = one * q;
        limit(o.basis);
      }
      if (i.type === 'caravan') o.notes.push('Only the first 50 caravans in the state get the capital subsidy. The next 100 get motor vehicle tax back instead.');
      else o.notes.push('The ' + u.word + ' must run at least 6 months a year for 5 consecutive years and cannot be sold or transferred within the policy period.');
    } else if (k === 'spend') {
      var sp = n('spend');
      o.basis = sp; o.basisName = u.film ? 'Eligible cost of production in Gujarat' : 'Eligible spend';
      if (sp < u.min) no('The minimum ' + (u.film ? 'cost of production in Gujarat' : 'spend') + ' is ' + money(u.min) + '. Yours is ' + money(sp) + '.');
      if (o.status === 'no') return finish();
      var v = Math.min(0.25 * sp, u.cap);
      row(u.film ? 'Film subsidy' : 'Capital subsidy', slabWork(u, sp), v);
      if (u.film && i.type !== 'feature' && v > 1.5 * CR) o.notes.push('Confirm the cap in writing. The policy resolution gives ₹5 crore, but the government\'s highlights booklet shows ₹1.5 crore for films other than feature films.');
      if (u.film) o.notes.push('Leave out lead actors\' fees, marketing, distribution, publicity, financing costs and general overheads. Only bank payments to payees with a GST registration or PAN count.');
      else { o.tranche = v; o.notes.push('Operators applying for Shivrajpur or Dharoi may be considered for customised incentives, with prior approval.'); limit(sp); }
    } else if (k === 'mice') {
      if (o.status === 'no') return finish();
      var t = null;
      MICE.forEach(function (m) { if (!t && n('days') >= m.days && n('rent') >= m.rent && (n('del') >= m.del || n('area') >= m.area || n('exh') >= m.exh)) t = m; });
      if (!t) {
        var m = MICE[2];
        if (n('days') < m.days) no('The event must run at least 2 days.');
        if (n('rent') < m.rent) no('Venue rental must be at least ₹75 lakh.');
        if (n('del') < m.del && n('area') < m.area && n('exh') < m.exh) no('The event needs one of these: 2,000 delegates, 3,500 sq m of booked area, or 150 exhibitors.');
        return finish();
      }
      o.basis = n('rent'); o.basisName = 'Venue rental'; o.tier = t.n + ' event';
      row('Venue rental support', t.r * 100 + '% of ' + money(n('rent')) + (t.r * n('rent') > t.cap ? ', capped at ' + money(t.cap) : ''), Math.min(t.r * n('rent'), t.cap));
    } else if (k === 'orange') {
      var rv = n('revenue');
      if (rv < 2 * CR) no('Net ticket revenue must be at least ₹2 crore. Yours is ' + money(rv) + '.');
      if (o.status === 'no') return finish();
      o.basis = rv; o.basisName = 'Net ticket revenue'; o.tier = rv > 5 * CR ? 'Mega event' : 'Large event';
      var raw = 0.20 * Math.min(rv, 5 * CR) + 0.25 * Math.max(0, rv - 5 * CR);
      row('Event incentive', (rv > 5 * CR ? '20% of the first ₹5 crore, plus 25% of ' + money(rv - 5 * CR) : '20% of ' + money(rv)) + (raw > 5 * CR ? ', capped at ₹5 crore' : ''), Math.min(raw, 5 * CR));
      o.notes.push('Only revenue for three event days counts, and you must name those days when you register. A multi-day pass is split equally across the days it covers.');
    } else if (k === 'home') {
      var hr = Math.floor(n('hrooms'));
      if (hr > 9) no('A homestay can have at most 9 rooms.');
      if (o.status === 'no') return finish();
      if (i.st) {
        row('Capital incentive for a new homestay', hr === 1 ? 'One room' : 'Two rooms or more', hr === 1 ? 1 * L : 2 * L);
        o.notes.push('Homestays can also get ₹25,000 for maintaining the homestay and completing training. We have not added it, because the policy allows only one grant per applicant.');
        o.notes.push('Up to 250 homestays are supported each year in tribal areas.');
      } else row('One-time homestay support', 'For maintaining the homestay and completing training', 25000);
      o.notes.push('Registered homestays also pay electricity, water and property tax at residential rates.');
    } else if (k === 'expo') {
      if (o.status === 'no') return finish();
      var e = EXPO[i.expo], ev = Math.min(Math.max(1, Math.floor(n('events'))), e.ev);
      if (n('events') > e.ev) o.notes.push('The limit for this kind of exhibition is ' + e.ev + (e.ev > 1 ? ' events' : ' event') + ' a year.');
      row('Space rent support', ev + ' × ' + (e.r * n('stall') > e.cap ? money(e.cap) + ' (the cap per event)' : e.r * 100 + '% of ' + money(n('stall'))), Math.min(e.r * n('stall'), e.cap) * ev);
    } else if (k === 'train') {
      if (o.status === 'no') return finish();
      var sg = Math.min(50, Math.floor(n('tspl'))), gg = Math.min(50 - sg, Math.floor(n('tgen')));
      if (Math.floor(n('tspl')) + Math.floor(n('tgen')) > 50) o.notes.push('Support is for up to 50 trainees per unit. We counted SC, ST and women trainees first.');
      row('SC, ST and women trainees', sg + ' × 60% of ' + money(n('tcost')) + (0.6 * n('tcost') > 6000 ? ', capped at ₹6,000 each' : ''), sg * Math.min(0.6 * n('tcost'), 6000));
      row('Other trainees', gg + ' × 50% of ' + money(n('tcost')) + (0.5 * n('tcost') > 6000 ? ', capped at ₹6,000 each' : ''), gg * Math.min(0.5 * n('tcost'), 6000));
    } else if (k === 'research') {
      if (o.status === 'no') return finish();
      row('Research cost', '50% of ' + money(n('rcost')) + (0.5 * n('rcost') > 10 * L ? ', capped at ₹10 lakh a year' : ''), Math.min(0.5 * n('rcost'), 10 * L));
    }
    return finish();

    function cert() { // cl. 12.5
      if (n('green')) row('Green building certification', '75% of the fee' + (0.75 * n('green') > 20 * L ? ', capped at ₹20 lakh' : ''), Math.min(0.75 * n('green'), 20 * L));
      if (n('gstc')) row('Sustainable tourism certification', '75% of the fee' + (0.75 * n('gstc') > 10 * L ? ', capped at ₹10 lakh' : ''), Math.min(0.75 * n('gstc'), 10 * L));
    }
    function limit(inv) { // cl. 16 g: all Central and State assistance together cannot exceed eligible capital investment
      var over = o.total + n('other') - inv;
      if (over > 0) {
        over = Math.min(over, o.total);
        row('Adjustment to the overall limit', 'All government assistance together cannot exceed eligible capital investment', -over);
        o.tranche = Math.min(o.tranche, o.total);
      }
    }
  }

  var api = { compute: compute, UNITS: UNITS, money: money, TRANCHES: TRANCHES, EXPO: EXPO };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // Page
  var d = root.document, $ = function (id) { return d.getElementById(id); }, box = $('tsc');
  if (!box) return;
  var sel = $('ts-type'), groups = {};
  Object.keys(UNITS).forEach(function (key) {
    var u = UNITS[key];
    if (!groups[u.g]) { groups[u.g] = d.createElement('optgroup'); groups[u.g].label = u.g; sel.appendChild(groups[u.g]); }
    var op = d.createElement('option'); op.value = key; op.textContent = u.n; groups[u.g].appendChild(op);
  });
  var fields = Array.prototype.slice.call(box.querySelectorAll('[data-k]'));
  function read() {
    var i = { type: sel.value };
    fields.forEach(function (f) {
      var key = f.getAttribute('data-k');
      if (f.type === 'checkbox') i[key] = f.checked;
      else if (f.type === 'number') i[key] = (parseFloat(f.value) || 0) * (+f.getAttribute('data-x') || 1);
      else i[key] = f.value;
    });
    i.st = i.st === '1';
    return i;
  }
  function visible(i) {
    var u = UNITS[i.type], k = u.kind, cap = k === 'cap', t = i.type, next = t === 'caravan' && i.slot === 'next';
    return { kindp: cap, cod: cap || k === 'veh' || t === 'adventure', intim: (cap && i.kindp === 'constr') || ((cap || k === 'veh' || t === 'adventure') && i.cod === 'pipe'),
      capb: cap && i.kindp === 'exp', capa: cap && i.kindp === 'exp', civil: cap, plant: cap, elec: cap, infra: cap, know: cap && !!u.kh, rooms: !!u.rooms, land: !!u.land,
      cost: k === 'veh' && !next, mvtax: next, count: k === 'veh', owner: t === 'boat', cgroup: t === 'caravan', slot: t === 'caravan', spend: k === 'spend',
      days: k === 'mice', rent: k === 'mice', del: k === 'mice', area: k === 'mice', exh: k === 'mice', revenue: k === 'orange', hrooms: k === 'home', st: k === 'home',
      expo: k === 'expo', stall: k === 'expo', events: k === 'expo', tcost: k === 'train', tgen: k === 'train', tspl: k === 'train', rcost: k === 'research',
      stamp: cap && i.kindp !== 'exp', duty: cap && i.kindp !== 'exp', conv: cap && !!u.her, green: cap, gstc: cap, other: cap || k === 'veh' || t === 'adventure', meets: !!u.req };
  }
  function calc() {
    var i = read(), u = UNITS[i.type], vis = visible(i);
    fields.forEach(function (f) {
      var key = f.getAttribute('data-k'), w = f.closest('[data-w]'), on = !!vis[key];
      w.hidden = !on;
      if (!on) i[key] = f.type === 'checkbox' ? false : f.type === 'number' ? 0 : i[key];
      var echo = w.querySelector('.echo');
      if (echo) echo.textContent = f.hasAttribute('data-m') && i[key] ? '= ' + money(i[key]) : '';
    });
    $('ts-more').hidden = !vis.other;
    $('ts-req').textContent = u.req ? 'My project meets this requirement: ' + u.req + '.' : '';
    $('ts-spendl').textContent = u.film ? 'Production cost spent in Gujarat (₹\u00a0lakh)' : 'Spend on equipment (₹\u00a0lakh)';
    $('ts-costl').textContent = 'Eligible cost of one ' + (u.word || 'vessel') + ' (₹\u00a0lakh)';
    $('ts-countl').textContent = 'How many ' + (u.word || 'vessel') + 's?';

    var o = compute(i), v = $('ts-v'), res = $('ts-res');
    var li = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; };
    v.className = 'verdict' + (o.status === 'no' || o.status === 'case' ? ' verdict--y' : '');
    res.hidden = o.status === 'no' || o.status === 'empty';
    if (o.status === 'empty') { v.innerHTML = '<b>Enter your figures</b>Fill in the boxes above to see the subsidy.'; return; }
    if (o.status === 'no') { v.innerHTML = '<b>Not eligible as entered</b>' + li(o.reasons); return; }
    v.innerHTML = o.status === 'case' ? '<b>Needs case-by-case approval</b>' + li(o.reasons) : '<b>Eligible as entered</b>' + u.n + (o.tier ? ', ' + o.tier.toLowerCase() : '') + '. The final amount depends on verification and sanction by the government.';

    var single = o.total - o.tranche;
    $('ts-out').innerHTML = (o.basis ? '<div><span>' + o.basisName + '</span><b>' + money(o.basis) + '</b></div>' : '') +
      '<div class="best"><span>Total support' + (o.status === 'case' ? ', if approved' : '') + '</span><b>' + money(o.total) + '</b></div>' +
      (o.tranche && Math.round(single) > 0 ? '<div><span>Capital subsidy</span><b>' + money(o.tranche) + '</b></div><div><span>Reimbursements</span><b>' + money(single) + '</b></div>' : '');
    $('ts-rows').innerHTML = '<table class="ctab"><thead><tr><th>Support</th><th>Amount</th></tr></thead><tbody>' + o.rows.map(function (r) {
      return '<tr><th scope="row">' + r.n + '<small>' + r.w + '</small></th><td>' + money(r.a) + '</td></tr>';
    }).join('') + '<tr class="tot"><th scope="row">Total</th><td>' + money(o.total) + '</td></tr></tbody></table>';
    var when = ['After operations start, inspection and sanction', 'After 1 year of operations', 'After 2 years', 'After 3 years'];
    $('ts-trw').hidden = !o.tranche;
    $('ts-tr').innerHTML = '<table class="ctab"><thead><tr><th>Capital subsidy instalment</th><th>Share</th><th>Amount</th></tr></thead><tbody>' + TRANCHES.map(function (p, n) {
      return '<tr><th scope="row">' + (n + 1) + '. ' + when[n] + '</th><td>' + p * 100 + '%</td><td>' + money(p * o.tranche) + '</td></tr>';
    }).join('') + '</tbody></table>';
    $('ts-notes').innerHTML = o.notes.concat(u.kind === 'cap' || u.kind === 'veh' || i.type === 'adventure' ? ['Apply on the Investor Facilitation Portal within 365 days of starting commercial operations.', 'The unit must stay in commercial operation for at least 5 years, or the subsidy can be recovered.']
      : u.film ? ['Apply on the Investor Facilitation Portal within 365 days of public release. The subsidy is paid in one instalment.']
      : u.kind === 'mice' || u.kind === 'orange' ? ['Apply on the Investor Facilitation Portal within 365 days of the event. The support is paid in one instalment.'] : ['This support is paid in one instalment after the claim is verified.']).map(function (x) { return '<li>' + x + '</li>'; }).join('');
  }
  fields.concat([sel]).forEach(function (f) { f.addEventListener('input', calc); f.addEventListener('change', calc); });
  sel.addEventListener('change', function () { fields.forEach(function (f) { if (f.getAttribute('data-k') === 'meets') f.checked = false; }); calc(); });
  calc();
})(typeof window !== 'undefined' ? window : this);
