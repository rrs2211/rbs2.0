/* Residency checkers on tools.html: US substantial presence test (#spt) and India residential status (#india-res). */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var n = function (id) { var v = parseFloat(($(id) || {}).value); return isNaN(v) || v < 0 ? 0 : v; };
  var on = function (id) { return !!($(id) && $(id).checked); };
  function show(id, title, text) { var el = $(id); if (el) el.innerHTML = '<b>' + title + '</b>' + text; }

  // US substantial presence test, calendar year 2026
  if ($('spt')) {
    var spt = function () {
      var c = Math.min(n('s-c'), 366), p1 = Math.min(n('s-p1'), 365), p2 = Math.min(n('s-p2'), 366);
      var w = c + p1 / 3 + p2 / 6, wf = Math.floor(w * 100) / 100;
      $('s-w').textContent = wf.toLocaleString('en-US', { maximumFractionDigits: 2 });
      $('s-cur').textContent = c;
      if (on('s-gc')) { show('s-v', 'US resident for 2026', 'A green card held at any time in the year makes you a resident under the green card test, whatever the day count.'); return; }
      if (c >= 31 && w >= 183) {
        show('s-v', 'US resident for 2026', 'You meet the substantial presence test. You are taxed on worldwide income, and Indian accounts may need an FBAR. If you arrived during 2026, this may be a dual-status year.');
      } else if (c < 31) {
        show('s-v', 'Not a resident under this test', 'You were in the US for fewer than 31 days in 2026, so the test is not met whatever the earlier years show.');
      } else {
        var need = Math.ceil(183 - p1 / 3 - p2 / 6 - c);
        show('s-v', 'Not a resident under this test', 'Your weighted total is under 183. ' + (need > 0 && need <= 60 ? 'About ' + need + ' more day' + (need === 1 ? '' : 's') + ' in the US in 2026 would make you a resident.' : ''));
      }
    };
    ['s-c', 's-p1', 's-p2', 's-gc'].forEach(function (id) { $(id).addEventListener('input', spt); $(id).addEventListener('change', spt); });
    spt();
  }

  // India residential status, tax year 2026-27 (1 April 2026 to 31 March 2027)
  if ($('india-res')) {
    var ir = function () {
      var days = n('r-days'), prev4 = n('r-prev4'), nr10 = n('r-nr10'), prev7 = n('r-prev7');
      var who = $('r-who').value, hi = $('r-inc').value === '1', taxed = $('r-taxed').value === '1';
      var res = false, why = '', soft = false;
      if (days >= 182) { res = true; why = 'You were in India for ' + days + ' days, which is 182 or more.'; }
      else {
        var limit = 60;
        if (who === 'emp') limit = 182;
        else if (who === 'visit') limit = hi ? 120 : 182;
        if (limit < 182 && days >= limit && prev4 >= 365) {
          res = true; soft = limit === 120;
          why = 'You were in India for ' + days + ' days this year and ' + prev4 + ' days in the previous four years.' + (soft ? ' The 120-day rule applies because your Indian income is above ₹15 lakh.' : '');
        }
      }
      var deemed = false;
      if (!res && who !== 'foreign' && hi && !taxed) { res = true; deemed = true; why = 'As an Indian citizen with Indian income above ₹15 lakh who is not liable to tax in any other country, you are deemed resident.'; }
      if (!res) {
        var reason = who === 'emp' ? 'In the year you leave India for a job abroad, only the 182-day test applies.' : who === 'visit' ? 'For an Indian citizen or person of Indian origin on a visit, the 60-day test becomes ' + (hi ? '120' : '182') + ' days.' : 'You meet neither the 182-day test nor the 60 plus 365-day test.';
        show('r-v', 'Non-resident (NRI) for 2026-27', reason + ' Only income earned or received in India is taxed.');
        return;
      }
      var rnor = deemed || soft || nr10 >= 9 || (prev7 > 0 && prev7 <= 729);
      if (rnor) show('r-v', 'Resident but not ordinarily resident (RNOR)', why + ' You are RNOR because ' + (deemed ? 'deemed residents are always RNOR' : soft ? 'residents under the 120-day rule are always RNOR' : nr10 >= 9 ? 'you were non-resident in at least 9 of the previous 10 years' : 'you spent 729 days or less in India in the previous 7 years') + '. Foreign income is generally not taxed in India unless it is received in India or comes from a business controlled from India.');
      else show('r-v', 'Resident and ordinarily resident', why + ' Your worldwide income is taxed in India, and foreign assets go in Schedule FA of your return.');
    };
    ['r-days', 'r-prev4', 'r-nr10', 'r-prev7', 'r-who', 'r-inc', 'r-taxed'].forEach(function (id) { $(id).addEventListener('input', ir); $(id).addEventListener('change', ir); });
    ir();
  }
})();
