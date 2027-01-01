/* RB Shah admin panel: the Enquiries and Visitors tabs. Data comes from worker/track.js. Loaded before admin.js. */
window.RBS_TRACK = function (A) {
  'use strict';
  var h = A.h, api = A.api, app = A.app;
  function n(x) { return Number(x || 0).toLocaleString('en-IN'); }
  function plural(x, w) { return n(x) + ' ' + w + (x === 1 ? '' : 's'); }

  // =====================================================================
  // Enquiries
  // =====================================================================
  var PILL = { 'New': 'new', 'Contacted': 'sched', 'Meeting booked': 'sched', 'Proposal sent': 'sched', 'Won': 'live', 'Closed': 'draft' };
  var view = { status: 'All', kind: '', q: '' };

  function due(e) { return e.follow_up && e.follow_up <= A.today() && e.status !== 'Won' && e.status !== 'Closed'; }
  function pageLink(p) { return p ? h('a', { href: p, target: '_blank', rel: 'noopener', text: p === '/' ? 'Home page' : p }) : null; }
  function waNumber(p) { var x = String(p).replace(/\D/g, '').replace(/^0+/, ''); return x.length === 10 ? '91' + x : x; }

  function enquiries() {
    api('GET', '/enquiries').then(function (j) {
      A.clean();
      var all = j.enquiries, list = h('div'), pills = h('div', { className: 'pills', role: 'group', 'aria-label': 'Status' });
      var owners = h('datalist', { id: 'owners' });
      var kinds = all.map(function (e) { return e.kind; }).filter(function (k, i, a) { return a.indexOf(k) === i; }).sort();
      if (kinds.indexOf(view.kind) < 0) view.kind = '';
      var kind = h('select', { 'aria-label': 'Type', on: { change: function () { view.kind = kind.value; draw(); } } },
        h('option', { value: '', text: 'All types' }), kinds.map(function (k) { return h('option', { value: k, text: k, selected: k === view.kind }); }));
      var find = h('input', { type: 'text', placeholder: 'Search name, phone, service…', 'aria-label': 'Search', value: view.q, on: { input: function () { view.q = find.value; draw(); } } });

      function match(e, status) {
        if (status === 'Follow-up due' ? !due(e) : status !== 'All' && e.status !== status) return false;
        if (view.kind && e.kind !== view.kind) return false;
        var q = view.q.trim().toLowerCase();
        return !q || [e.name, e.email, e.phone, e.company, e.service, e.message, e.owner, e.source, e.page, e.notes].join(' ').toLowerCase().indexOf(q) >= 0;
      }
      function save(e, patch, el) {
        el.disabled = true;
        api('PATCH', '/enquiries/' + e.id, patch).then(function () {
          Object.keys(patch).forEach(function (k) { e[k] = patch[k]; });
          A.toast('Saved'); draw();
        }, function (x) { el.disabled = false; A.fail(x); });
      }
      function draw() {
        pills.innerHTML = '';
        ['All'].concat(j.statuses, 'Follow-up due').forEach(function (s) {
          var c = all.filter(function (e) { return match(e, s); }).length;
          pills.appendChild(h('button', { type: 'button', 'aria-pressed': view.status === s ? 'true' : 'false', on: { click: function () { view.status = s; draw(); } } }, s + ' ', h('span', { className: 'muted', text: n(c) })));
        });
        owners.innerHTML = '';
        all.map(function (e) { return e.owner; }).filter(function (o, i, a) { return o && a.indexOf(o) === i; }).forEach(function (o) { owners.appendChild(h('option', { value: o })); });
        list.innerHTML = '';
        var rows = all.filter(function (e) { return match(e, view.status); });
        if (!rows.length) {
          list.appendChild(h('div', { className: 'card' }, h('p', { text: all.length ? 'No enquiries match.' : 'No enquiries yet. Every form sent from the website will appear here from now on. Earlier ones are only in your email.' })));
          return;
        }
        list.appendChild(h('div', { className: 'scroll' }, h('table', { className: 'list enq' },
          h('thead', null, h('tr', null, ['Received', 'Who', 'Service', 'Came from', 'Status', 'Following up', 'Next follow-up'].map(function (t) { return h('th', { text: t }); }))),
          h('tbody', null, rows.map(function (e) {
            var st = h('select', { 'aria-label': 'Status of ' + e.name, on: { change: function () { save(e, { status: st.value }, st); } } }, j.statuses.map(function (s) { return h('option', { value: s, text: s, selected: s === e.status }); }));
            var ow = h('input', { type: 'text', value: e.owner, placeholder: 'Nobody yet', 'aria-label': 'Following up ' + e.name, on: { change: function () { save(e, { owner: ow.value.trim() }, ow); } } });
            ow.setAttribute('list', 'owners');
            var fu = h('input', { type: 'date', value: e.follow_up, 'aria-label': 'Next follow-up for ' + e.name, on: { change: function () { save(e, { follow_up: fu.value }, fu); } } });
            return h('tr', null,
              h('td', { className: 'nowrap' }, A.fmtDate(e.day), h('div', { className: 'muted small', text: new Date(e.created_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) })),
              h('td', null, h('button', { type: 'button', className: 'name', text: e.name || e.email, on: { click: function () { detail(e, j); } } }), h('div', { className: 'muted small', text: [e.company, e.phone || e.email].filter(Boolean).join(' · ') })),
              h('td', null, e.service || 'Not given', h('div', { className: 'muted small', text: e.kind })),
              h('td', null, e.source || 'Direct', h('div', { className: 'muted small' }, pageLink(e.page))),
              h('td', null, st), h('td', null, ow),
              h('td', null, fu, due(e) ? h('span', { className: 'pill due', text: 'Due' }) : null));
          })))));
      }
      app.innerHTML = '';
      app.appendChild(h('div', { className: 'bar' },
        h('div', { className: 'grow' }, h('h1', { text: 'Enquiries' }), h('p', { className: 'muted small', text: 'Every form sent from the website. Click a name to read the message and add notes. Add phone and WhatsApp enquiries yourself.' })),
        h('button', { type: 'button', text: 'Download CSV', on: { click: function () { csv(all.filter(function (e) { return match(e, view.status); })); } } }),
        h('button', { type: 'button', className: 'primary', text: 'Add enquiry', on: { click: function () { detail(null, j); } } })));
      app.appendChild(pills);
      app.appendChild(h('div', { className: 'bar filters' }, find, kind));
      app.appendChild(owners);
      app.appendChild(list);
      draw();
    }, A.fail);
  }

  function detail(e, j) {
    var add = !e, f = {};
    e = e || { status: 'New' };
    function inp(key, label, type) {
      f[key] = type === 'area' ? h('textarea', { value: e[key] || '' }) : h('input', { type: type || 'text', value: e[key] || '' });
      if (key === 'owner') f[key].setAttribute('list', 'owners2');
      f[key].addEventListener('input', A.markDirty);
      return h('label', null, label, f[key]);
    }
    function back() { if (A.guard()) enquiries(); }
    f.status = h('select', { on: { change: A.markDirty } }, j.statuses.map(function (s) { return h('option', { value: s, text: s, selected: s === e.status }); }));
    var btn = h('button', { type: 'button', className: 'primary', text: add ? 'Add enquiry' : 'Save', on: { click: function () {
      var o = {};
      Object.keys(f).forEach(function (k) { o[k] = f[k].value.trim(); });
      if (!o.name) { A.toast('Please give a name', true); f.name.focus(); return; }
      btn.disabled = true;
      api(add ? 'POST' : 'PATCH', '/enquiries' + (add ? '' : '/' + e.id), o).then(function () { A.clean(); A.toast(add ? 'Added' : 'Saved'); enquiries(); }, function (x) { btn.disabled = false; A.fail(x); });
    } } });
    app.innerHTML = '';
    app.appendChild(h('div', { className: 'bar' },
      h('button', { type: 'button', className: 'link', text: '← All enquiries', on: { click: back } }), h('div', { className: 'grow' }),
      add ? null : h('button', { type: 'button', className: 'danger', text: 'Delete', on: { click: function () {
        if (!confirm('Delete this enquiry for good? The original email stays in your inbox.')) return;
        api('DELETE', '/enquiries/' + e.id).then(function () { A.clean(); A.toast('Deleted'); enquiries(); }, A.fail);
      } } }), btn));
    app.appendChild(h('h1', { text: add ? 'Add an enquiry' : e.name }));
    if (!add) {
      app.appendChild(h('p', { className: 'muted small' }, e.kind + ', ' + new Date(e.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) + (e.place ? ', from ' + e.place : ''),
        e.page ? [document.createTextNode('. Page: '), pageLink(e.page)] : null, e.first_page && e.first_page !== e.page ? [document.createTextNode('. First page opened: '), pageLink(e.first_page)] : null));
      var wa = waNumber(e.phone || '');
      app.appendChild(h('div', { className: 'bar' },
        e.email ? h('a', { className: 'btn', href: 'mailto:' + encodeURIComponent(e.email).replace('%40', '@'), text: 'Email' }) : null,
        wa ? h('a', { className: 'btn', href: 'tel:+' + wa, text: 'Call' }) : null,
        wa ? h('a', { className: 'btn', href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener', text: 'WhatsApp' }) : null));
    }
    app.appendChild(h('datalist', { id: 'owners2' }, j.enquiries.map(function (x) { return x.owner; }).filter(function (o, i, a) { return o && a.indexOf(o) === i; }).map(function (o) { return h('option', { value: o }); })));
    app.appendChild(h('div', { className: 'card' }, h('div', { className: 'row' },
      h('label', null, 'Status', f.status), inp('owner', 'Following up'), inp('follow_up', 'Next follow-up', 'date')), inp('notes', 'Your notes', 'area')));
    app.appendChild(h('div', { className: 'card' }, h('div', { className: 'row' },
      inp('name', 'Name'), inp('company', 'Company'), inp('phone', 'Phone'), inp('email', 'Email'), inp('service', 'Service'), inp('source', 'Came from')), inp('message', 'Message', 'area')));
  }

  function csv(rows) {
    var cols = [['day', 'Date'], ['kind', 'Type'], ['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['service', 'Service'], ['source', 'Came from'], ['page', 'Page'], ['place', 'Place'], ['status', 'Status'], ['owner', 'Following up'], ['follow_up', 'Next follow-up'], ['message', 'Message'], ['notes', 'Notes']];
    // Text typed by a visitor must not run as a formula when the file is opened in Excel.
    function cell(v) { v = String(v || ''); if (/^[=@+\-\t\r]/.test(v) && !/^[+\-]?[\d\s()\-]+$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var t = [cols.map(function (c) { return c[1]; }).join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return cell(r[c[0]]); }).join(','); })).join('\r\n');
    var a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })), download: 'enquiries-' + A.today() + '.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // =====================================================================
  // Visitors
  // =====================================================================
  var days = 30, sort = 'views';
  function time(s) {
    if (s == null) return '–';
    s = Math.round(s);
    return s < 60 ? s + ' sec' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + s % 60 + ' sec' : '');
  }
  function addDays(iso, k) { return new Date(Date.parse(iso) + k * 86400000).toISOString().slice(0, 10); }
  function country(c) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch (e) { return c; } }

  function visitors() {
    api('GET', '/visitors?days=' + days).then(function (j) {
      A.clean();
      app.innerHTML = '';
      var pick = h('select', { 'aria-label': 'Period', on: { change: function () { days = Number(pick.value); visitors(); } } },
        [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']].map(function (o) { return h('option', { value: o[0], text: o[1], selected: o[0] === days }); }));
      app.appendChild(h('div', { className: 'bar' }, h('div', { className: 'grow' }, h('h1', { text: 'Visitors' }),
        h('p', { className: 'muted small', text: 'A visit is one browser tab, so the same person coming back later counts again. Browsers you have signed in to this panel with are not counted.' })), h('div', null, pick)));
      if (!j.since) { app.appendChild(h('div', { className: 'card' }, h('p', { text: 'No visits recorded yet. Counting starts from the day this went live.' }))); return; }
      if (j.since > j.from) app.appendChild(h('p', { className: 'note', text: 'Counting started on ' + A.fmtDate(j.since) + ', so this period is not complete yet.' }));

      var by = {}, act = { whatsapp: 0, call: 0, email: 0, booking: 0, booked: 0 }, enq = 0;
      j.clicks.forEach(function (c) { act[c.kind] += c.n; by[c.path] = by[c.path] || {}; by[c.path][c.kind] = c.n; });
      j.enquiries.forEach(function (e) { enq += e.n; by[e.path] = by[e.path] || {}; by[e.path].enq = e.n; });
      var full = j.since <= addDays(j.from, -j.days);
      function tile(label, value, now, was) {
        var p = full && was ? Math.round((now - was) / was * 100) : null;
        return h('div', { className: 'tile' }, h('span', { className: 'muted small', text: label }), h('b', { text: value }),
          p == null ? null : h('span', { className: 'muted small', text: p === 0 ? 'Same as the period before' : (p > 0 ? '▲ ' : '▼ ') + Math.abs(p) + '% on the period before' }));
      }
      var t = j.totals, w = j.previous;
      app.appendChild(h('div', { className: 'tiles' },
        tile('Visits', n(t.visits), t.visits, w.visits), tile('Page views', n(t.views), t.views, w.views),
        tile('Average time per visit', time(t.visit_secs), t.visit_secs, w.visit_secs), tile('Average time per page', time(t.page_secs), t.page_secs, w.page_secs)));
      app.appendChild(h('div', { className: 'tiles' },
        tile('Forms sent', n(enq)), tile('WhatsApp taps', n(act.whatsapp)), tile('Call taps', n(act.call)), tile('Email taps', n(act.email)),
        tile('Booking taps', n(act.booking)), tile('Meetings booked', n(act.booked))));
      if (j.days > 1) app.appendChild(chart(j));

      var box = h('div');
      app.appendChild(h('h2', { text: 'Pages' }));
      app.appendChild(box);
      function pages() {
        var cols = [['views', 'Views'], ['visits', 'Visits'], ['secs', 'Average time'], ['whatsapp', 'WhatsApp'], ['call', 'Calls'], ['book', 'Bookings'], ['enq', 'Forms']];
        function val(p, k) { var c = by[p.path] || {}; return k === 'book' ? (c.booking || 0) + (c.booked || 0) : k in p ? p[k] : c[k] || 0; }
        box.innerHTML = '';
        box.appendChild(h('div', { className: 'scroll' }, h('table', { className: 'list nums' },
          h('thead', null, h('tr', null, h('th', { text: 'Page' }), cols.map(function (c) {
            return h('th', { 'aria-sort': sort === c[0] ? 'descending' : 'none' }, h('button', { type: 'button', text: c[1] + (sort === c[0] ? ' ↓' : ''), on: { click: function () { sort = c[0]; pages(); } } }));
          }))),
          h('tbody', null, j.pages.slice().sort(function (a, b) { return (val(b, sort) || 0) - (val(a, sort) || 0) || b.views - a.views; }).map(function (p) {
            return h('tr', null, h('td', null, h('b', { text: p.title || p.path }), h('div', { className: 'small' }, h('a', { className: 'muted', href: p.path, target: '_blank', rel: 'noopener', text: p.path }))),
              cols.map(function (c) { var v = val(p, c[0]); return h('td', { text: c[0] === 'secs' ? time(v) : v ? n(v) : '–' }); }));
          })))));
      }
      pages();
      function bars(title, rows, name) {
        var max = Math.max.apply(null, rows.map(function (r) { return r.visits; }).concat(1));
        return h('div', { className: 'card' }, h('h2', { text: title }), rows.map(function (r) {
          var fill = h('i'); fill.style.width = Math.max(1, r.visits / max * 100) + '%';
          return h('div', { className: 'hbar' }, h('span', { text: name(r) }), h('b', { text: n(r.visits) }), h('div', null, fill));
        }));
      }
      app.appendChild(h('div', { className: 'three' },
        bars('How they found you', j.sources, function (r) { return r.source || 'Direct or not known'; }),
        bars('Where they are', j.places, function (r) { return (r.region ? r.region + ', ' : '') + (r.country ? country(r.country) : 'Not known'); }),
        bars('What they use', j.devices, function (r) { return r.device; })));
    }, A.fail);
  }

  // Visits per day, or per week when the period is long. Plain columns, one colour; hover, tap or Tab shows the figures.
  function chart(j) {
    var got = {}, pts = [], step = j.days > 92 ? 7 : 1, max = 0;
    j.daily.forEach(function (d) { got[d.day] = d; });
    for (var i = 0; i < j.days; i += step) {
      var p = { day: addDays(j.from, i), visits: 0, views: 0 };
      p.end = addDays(p.day, Math.min(step, j.days - i) - 1);
      for (var k = 0; k < step; k++) { var g = got[addDays(p.day, k)]; if (g) { p.visits += g.visits; p.views += g.views; } }
      max = Math.max(max, p.visits); pts.push(p);
    }
    var mag = Math.pow(10, Math.floor(Math.log10(Math.max(max, 1)))), top = [1, 2, 4, 5, 10].map(function (m) { return m * mag; }).filter(function (m) { return m >= max; })[0];
    if (top < 2) top = 2;
    var tip = h('div', { className: 'tip', hidden: true }), plot = h('div', { className: 'plot' });
    [top, top / 2, 0].forEach(function (v) { var l = h('span', { className: 'grid' }, h('em', { text: n(v) })); l.style.bottom = v / top * 100 + '%'; plot.appendChild(l); });
    function short(iso) { return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }
    var cols = h('div', { className: 'cols' });
    pts.forEach(function (p, i) {
      var bar = h('i'); bar.style.height = p.visits / top * 100 + '%';
      var text = (p.end === p.day ? '' : 'Week of ') + short(p.day) + ': ' + plural(p.visits, 'visit') + ', ' + plural(p.views, 'page view');
      function on() { tip.textContent = text; tip.hidden = false; tip.style.left = Math.min(82, Math.max(18, (i + .5) / pts.length * 100)) + '%'; }
      function off() { tip.hidden = true; }
      cols.appendChild(h('div', { className: 'col', tabIndex: 0, role: 'img', 'aria-label': text, on: { pointerenter: on, pointerleave: off, focus: on, blur: off } }, bar));
    });
    plot.appendChild(cols); plot.appendChild(tip);
    return h('div', { className: 'card' }, h('h2', { text: step === 7 ? 'Visits per week' : 'Visits per day' }), plot,
      h('div', { className: 'axis muted small' }, h('span', { text: short(pts[0].day) }), h('span', { text: short(pts[pts.length >> 1].day) }), h('span', { text: short(pts[pts.length - 1].day) })));
  }

  // This browser belongs to the office, so site.js leaves it out of the visitor counts.
  try { localStorage.setItem('rbs-nocount', '1'); } catch (e) {}
  return { enquiries: enquiries, visitors: visitors };
};
