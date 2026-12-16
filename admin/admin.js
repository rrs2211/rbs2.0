/* RB Shah admin panel: blog posts, services and prices. Talks to /api/admin/* (worker/admin.js). */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var META = { cats: [], helpLinks: {} };

  // ---------- helpers ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'on') Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
      else if (k in el && k !== 'list' && k !== 'type') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      [].concat(c).forEach(function (x) { if (x != null && x !== false) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
    }
    return el;
  }
  function toast(msg, err) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ''; }, err ? 6000 : 3000);
  }
  function api(method, path, body, isForm) {
    var opt = { method: method, headers: { 'X-RBS-Admin': '1' }, credentials: 'same-origin' };
    if (body !== undefined) {
      if (isForm) opt.body = body;
      else { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    }
    return fetch('/api/admin' + path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== '/login') { toast('Signed out. Reloading…', true); setTimeout(function () { location.reload(); }, 1200); }
        if (!r.ok || j.success === false) throw new Error(j.message || ('Error ' + r.status));
        return j;
      });
    });
  }
  function fail(e) { toast(e.message || String(e), true); }
  function slugify(s) {
    return String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
  }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function fmtDate(iso) { try { return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; } }
  var dirty = false;
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  function guard() { return !dirty || confirm('You have unsaved changes. Leave without saving?'); }
  function markDirty() { dirty = true; }

  // ---------- tabs ----------
  var tabs = document.querySelectorAll('[data-tab]');
  function show(tab) {
    if (!guard()) return;
    dirty = false;
    tabs.forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
    app.innerHTML = '';
    app.appendChild(h('p', { className: 'muted', text: 'Loading…' }));
    location.hash = tab;
    ({ blog: blogList, services: servicesTab, prices: pricesTab }[tab] || blogList)();
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-tab')); }); });
  document.getElementById('logout').addEventListener('click', function () {
    if (!guard()) return; dirty = false;
    api('POST', '/logout', {}).then(function () { location.reload(); }, fail);
  });

  // =====================================================================
  // Blog posts
  // =====================================================================
  function blogList() {
    api('GET', '/posts').then(function (j) {
      var posts = j.posts.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      var t = today();
      app.innerHTML = '';
      app.appendChild(h('div', { className: 'bar' },
        h('div', { className: 'grow' }, h('h1', { text: 'Blog posts' }),
          h('p', { className: 'muted small', text: 'Posts you write here appear on the blog page, the home page and the sitemap on their publish date. The 33 posts already on the site are not listed here.' })),
        h('button', { className: 'primary', text: 'New post', on: { click: function () { blogEdit(null); } } })));
      if (!posts.length) { app.appendChild(h('div', { className: 'card' }, h('p', { text: 'No posts yet. Click "New post" to write the first one.' }))); return; }
      var tb = h('tbody');
      posts.forEach(function (p) {
        var state = p.status !== 'published' ? ['draft', 'Draft'] : p.date > t ? ['sched', 'Scheduled'] : ['live', 'Live'];
        tb.appendChild(h('tr', null,
          h('td', null, h('b', { text: p.title }), h('div', { className: 'muted small', text: '/insights/' + p.slug })),
          h('td', { text: p.tag }),
          h('td', { text: fmtDate(p.date) }),
          h('td', null, h('span', { className: 'pill ' + state[0], text: state[1] })),
          h('td', null, h('div', { className: 'acts' },
            h('button', { text: 'Edit', on: { click: function () { blogEdit(p.slug); } } }),
            h('a', { className: 'btn', href: '/insights/' + p.slug + (state[0] === 'live' ? '' : '?preview=1'), target: '_blank', rel: 'noopener', text: state[0] === 'live' ? 'View' : 'Preview' }),
            h('button', { className: 'danger', text: 'Delete', on: { click: function () {
              if (!confirm('Delete "' + p.title + '"? This cannot be undone.')) return;
              api('DELETE', '/posts/' + p.slug).then(function () { toast('Post deleted'); blogList(); }, fail);
            } } })))));
      });
      app.appendChild(h('table', { className: 'list' },
        h('thead', null, h('tr', null, h('th', { text: 'Title' }), h('th', { text: 'Category' }), h('th', { text: 'Publish date' }), h('th', { text: 'Status' }), h('th', { text: '' }))), tb));
    }, fail);
  }

  function upload(file) {
    var fd = new FormData(); fd.append('file', file);
    return api('POST', '/media', fd, true).then(function (j) { return j.url; });
  }
  function pickImage(cb) {
    var inp = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
    inp.addEventListener('change', function () {
      if (!inp.files[0]) return;
      toast('Uploading image…');
      upload(inp.files[0]).then(function (url) { toast('Image uploaded'); cb(url); }, fail);
    });
    inp.click();
  }

  function blogEdit(slug) {
    var load = slug ? api('GET', '/posts/' + slug).then(function (j) { return j.post; }) : Promise.resolve(null);
    load.then(function (p) {
      var isNew = !p;
      p = p || { title: '', desc: '', tag: META.cats[0], date: today(), status: 'draft', image: '', stat: '', statlabel: '', short: '',
        keypoints: [], body: '<p></p>', help: ['We explain how this applies to you and what to do next.', 'We handle the filings and paperwork end to end.'],
        helplink: 'consulting', faq: [], sources: [] };
      dirty = false;
      app.innerHTML = '';
      var f = {};
      var form = h('div', { on: { input: markDirty, change: markDirty } });
      function field(label, el, hint) { return h('label', null, label, hint ? h('small', { text: ' ' + hint }) : null, el); }

      f.title = h('input', { type: 'text', value: p.title, maxLength: 200, on: { input: function () { if (isNew && !f.slug.dataset.touched) f.slug.value = slugify(f.title.value); } } });
      f.slug = h('input', { type: 'text', value: slug || '', disabled: !isNew, on: { input: function () { f.slug.dataset.touched = '1'; } } });
      f.desc = h('textarea', { maxLength: 400, rows: 2 }); f.desc.value = p.desc;
      f.tag = h('select', null, META.cats.map(function (c) { return h('option', { value: c, text: c, selected: c === p.tag }); }));
      f.date = h('input', { type: 'date', value: p.date });
      f.status = h('select', null, h('option', { value: 'draft', text: 'Draft (not public)', selected: p.status !== 'published' }), h('option', { value: 'published', text: 'Published', selected: p.status === 'published' }));

      // Header image
      var imgBox = h('div');
      function drawImg() {
        imgBox.innerHTML = '';
        if (p.image) imgBox.appendChild(h('img', { className: 'thumb', src: p.image, alt: '' }));
        imgBox.appendChild(h('div', { className: 'acts' },
          h('button', { type: 'button', text: p.image ? 'Replace image' : 'Upload image', on: { click: function () { pickImage(function (u) { p.image = u; markDirty(); drawImg(); }); } } }),
          p.image ? h('button', { type: 'button', className: 'link', text: 'Remove, use the automatic image', on: { click: function () { p.image = ''; markDirty(); drawImg(); } } }) : null));
      }
      drawImg();
      f.stat = h('input', { type: 'text', value: p.stat || '', maxLength: 14, placeholder: 'e.g. ₹12 lakh' });
      f.statlabel = h('input', { type: 'text', value: p.statlabel || '', maxLength: 80, placeholder: 'e.g. tax-free income under the new regime' });
      f.short = h('input', { type: 'text', value: p.short || '', maxLength: 120, placeholder: 'Shorter title for the image (optional)' });

      f.keypoints = h('textarea', { rows: 4 }); f.keypoints.value = (p.keypoints || []).join('\n');

      // Body editor
      var ed = h('div', { className: 'editor', contentEditable: 'true', spellcheck: true });
      ed.innerHTML = p.body || '<p></p>';
      ed.addEventListener('input', markDirty);
      ed.addEventListener('paste', function (e) {
        // Keep pasted structure (headings, lists, tables, links) but drop Word/Docs styling.
        var html = e.clipboardData && e.clipboardData.getData('text/html');
        if (!html) return;
        e.preventDefault();
        var doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('style,script,meta,link,title,o\\:p').forEach(function (n) { n.remove(); });
        doc.querySelectorAll('*').forEach(function (n) {
          [].slice.call(n.attributes).forEach(function (a) { if (['href', 'src', 'alt', 'colspan', 'rowspan'].indexOf(a.name) < 0) n.removeAttribute(a.name); });
        });
        document.execCommand('insertHTML', false, doc.body.innerHTML);
      });
      function cmd(c, v) { ed.focus(); document.execCommand(c, false, v); markDirty(); }
      var tools = h('div', { className: 'editor-tools' },
        h('button', { type: 'button', text: 'Heading', title: 'Section heading (shows in "On this page")', on: { click: function () { cmd('formatBlock', 'h2'); } } }),
        h('button', { type: 'button', text: 'Subheading', on: { click: function () { cmd('formatBlock', 'h3'); } } }),
        h('button', { type: 'button', text: 'Paragraph', on: { click: function () { cmd('formatBlock', 'p'); } } }),
        h('button', { type: 'button', innerHTML: '<b>B</b>', title: 'Bold', on: { click: function () { cmd('bold'); } } }),
        h('button', { type: 'button', innerHTML: '<i>I</i>', title: 'Italic', on: { click: function () { cmd('italic'); } } }),
        h('button', { type: 'button', text: '• List', on: { click: function () { cmd('insertUnorderedList'); } } }),
        h('button', { type: 'button', text: '1. List', on: { click: function () { cmd('insertOrderedList'); } } }),
        h('button', { type: 'button', text: 'Highlight box', title: 'Shaded box for an example or tip', on: { click: function () { cmd('formatBlock', 'blockquote'); } } }),
        h('button', { type: 'button', text: 'Link', on: { click: function () {
          var u = prompt('Link address (https://… or a page on this site such as /contact)');
          if (u) cmd('createLink', u.trim());
        } } }),
        h('button', { type: 'button', text: 'Remove link', on: { click: function () { cmd('unlink'); } } }),
        h('button', { type: 'button', text: 'Table', on: { click: function () {
          var c = parseInt(prompt('Number of columns', '2'), 10) || 2, r = parseInt(prompt('Number of rows (after the header row)', '3'), 10) || 3;
          c = Math.min(c, 6); r = Math.min(r, 30);
          var row = function (tag) { var s = '<tr>'; for (var i = 0; i < c; i++) s += '<' + tag + '>&nbsp;</' + tag + '>'; return s + '</tr>'; };
          var html = '<table><thead>' + row('th') + '</thead><tbody>'; for (var j = 0; j < r; j++) html += row('td'); html += '</tbody></table><p></p>';
          cmd('insertHTML', html);
        } } }),
        h('button', { type: 'button', text: 'Image', on: { click: function () {
          var sel = window.getSelection(), range = sel.rangeCount ? sel.getRangeAt(0) : null;
          pickImage(function (u) {
            ed.focus(); if (range) { sel.removeAllRanges(); sel.addRange(range); }
            var alt = prompt('Describe the image in a few words (for screen readers and Google)', '') || '';
            cmd('insertHTML', '<img src="' + u + '" alt="' + alt.replace(/[<>"&]/g, '') + '">');
          });
        } } }),
        h('button', { type: 'button', text: 'Clear formatting', on: { click: function () { cmd('removeFormat'); } } }));

      f.help = h('textarea', { rows: 3 }); f.help.value = (p.help || []).join('\n');
      f.helplink = h('select', null, Object.keys(META.helpLinks).map(function (k) { return h('option', { value: k, text: META.helpLinks[k], selected: k === p.helplink }); }));

      // FAQ rows
      var faqBox = h('div');
      function faqRow(q, a) {
        var row = h('div', { className: 'faq-row' },
          h('input', { type: 'text', value: q || '', placeholder: 'Question', on: { input: markDirty } }),
          h('input', { type: 'text', value: a || '', placeholder: 'Answer', on: { input: markDirty } }),
          h('button', { type: 'button', className: 'icon danger', text: '×', title: 'Remove', on: { click: function () { row.remove(); markDirty(); } } }));
        faqBox.appendChild(row);
      }
      (p.faq || []).forEach(function (x) { faqRow(x.q, x.a); });
      f.sources = h('textarea', { rows: 3, placeholder: 'CBDT circular 12/2026 | https://incometaxindia.gov.in/…' });
      f.sources.value = (p.sources || []).map(function (s) { return (s.label || '') + ' | ' + s.url; }).join('\n');


      function collect() {
        // Give each section heading an id so "On this page" can link to it.
        var used = {};
        ed.querySelectorAll('h2').forEach(function (n) {
          var id = slugify(n.textContent) || 'section'; var base = id, i = 2;
          while (used[id] || id === 'key-points' || id === 'how-we-help' || id === 'faq') id = base + '-' + (i++);
          used[id] = 1; n.id = id;
        });
        ed.querySelectorAll('h3').forEach(function (n) { n.removeAttribute('id'); });
        var lines = function (ta) { return ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); };
        return {
          title: f.title.value.trim(), desc: f.desc.value.trim(), tag: f.tag.value, date: f.date.value, status: f.status.value,
          image: p.image, stat: f.stat.value.trim(), statlabel: f.statlabel.value.trim(), short: f.short.value.trim(),
          keypoints: lines(f.keypoints), body: ed.innerHTML, help: lines(f.help), helplink: f.helplink.value,
          faq: [].map.call(faqBox.children, function (r) { var i = r.querySelectorAll('input'); return { q: i[0].value.trim(), a: i[1].value.trim() }; }).filter(function (x) { return x.q && x.a; }),
          sources: lines(f.sources).map(function (l) { var k = l.lastIndexOf('|'); return k < 0 ? { label: '', url: l } : { label: l.slice(0, k).trim(), url: l.slice(k + 1).trim() }; })
        };
      }
      function save(after) {
        var s = isNew ? slugify(f.slug.value || f.title.value) : slug;
        if (!s) { toast('Add a title first', true); return; }
        var body = collect();
        btnSave.disabled = true;
        api('PUT', '/posts/' + s, body).then(function (j) {
          dirty = false; btnSave.disabled = false;
          var live = j.post.status === 'published' && j.post.date <= today();
          toast(live ? 'Saved. The post is live (allow a minute for it to appear everywhere).' : j.post.status === 'published' ? 'Saved. It goes live on ' + fmtDate(j.post.date) + '.' : 'Draft saved.');
          if (isNew) { isNew = false; slug = s; f.slug.value = s; f.slug.disabled = true; }
          if (after) after(j.post);
        }, function (e) { btnSave.disabled = false; fail(e); });
      }
      var btnSave = h('button', { className: 'primary', type: 'button', text: 'Save', on: { click: function () { save(); } } });

      app.appendChild(h('div', { className: 'bar' },
        h('button', { className: 'link', type: 'button', text: '← All posts', on: { click: function () { if (guard()) { dirty = false; blogList(); } } } }),
        h('h1', { className: 'grow', text: isNew ? 'New post' : 'Edit post' }),
        h('button', { type: 'button', text: 'Save and preview', on: { click: function () {
          var w = window.open('about:blank', '_blank');
          save(function (post) { if (w) w.location = '/insights/' + post.slug + '?preview=1'; });
        } } }),
        btnSave));

      form.appendChild(h('div', { className: 'card' },
        field('Title', f.title),
        field('Web address', f.slug, isNew ? 'rbshah.co.in/insights/… (cannot be changed after the first save)' : 'cannot be changed'),
        field('Summary', f.desc, 'one or two sentences, shown under the title, on cards and in Google'),
        h('div', { className: 'row' }, field('Category', f.tag), field('Publish date', f.date, 'a future date schedules it'), field('Status', f.status))));

      form.appendChild(h('div', { className: 'card' },
        h('h2', { text: 'Header image' }),
        h('p', { className: 'muted small', text: 'Upload a picture (1200 × 630 works best), or leave it empty and the site draws one in the blog style from the category and the figures below.' }),
        imgBox,
        h('div', { className: 'row' }, field('Big figure', f.stat, 'optional'), field('Figure label', f.statlabel, 'optional')),
        field('Image title', f.short, 'optional')));

      form.appendChild(h('div', { className: 'card' },
        field('Key points', f.keypoints, 'one per line, shown in a box at the top (optional)'),
        h('label', null, 'Post'), tools, ed,
        h('p', { className: 'muted small', text: 'Tip: write in Word or Google Docs and paste here; headings, lists, tables and links are kept. Use "Heading" for each section so readers get the "On this page" list.' })));

      form.appendChild(h('div', { className: 'card' },
        h('h2', { text: 'How the RB Shah team can help' }),
        h('p', { className: 'muted small', text: 'Every post ends with this box. The button never points to the CA firm\'s page, to stay within ICAI rules.' }),
        field('What we do for the reader', f.help, 'one per line'),
        field('Button', f.helplink)));

      form.appendChild(h('div', { className: 'card' },
        h('h2', { text: 'Questions people ask (optional)' }), faqBox,
        h('button', { type: 'button', text: 'Add a question', on: { click: function () { faqRow('', ''); markDirty(); } } }),
        field('Sources (optional)', f.sources, 'one per line: name | link')));
      app.appendChild(form);
    }, fail);
  }

  // =====================================================================
  // Services
  // =====================================================================
  function parseServicesPage(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var sections = [];
    doc.querySelectorAll('main section[id]').forEach(function (sec) {
      var acc = sec.querySelector('.acc');
      if (!acc) return;
      var groups = [];
      acc.querySelectorAll('details').forEach(function (d) {
        var items = [];
        d.querySelectorAll('ul.subs > li').forEach(function (li) {
          var b = li.querySelector('b'), a = b && b.querySelector('a'), sp = li.querySelector('span');
          items.push({ name: b ? b.textContent.trim() : '', desc: sp ? sp.textContent.trim() : '', href: a ? a.getAttribute('href') : '' });
        });
        var h3 = d.querySelector('summary h3'), p = d.querySelector('summary p');
        groups.push({ title: h3 ? h3.textContent.trim() : '', sub: p ? p.textContent.trim() : '', open: d.hasAttribute('open'), items: items });
      });
      var h2 = sec.querySelector('h2');
      sections.push({ id: sec.id, title: h2 ? h2.textContent.trim() : sec.id, groups: groups });
    });
    return { sections: sections };
  }

  function servicesTab() {
    api('GET', '/services').then(function (j) {
      if (j.services) return { data: j.services, custom: true };
      return fetch('/services', { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (t) { return { data: parseServicesPage(t), custom: false }; });
    }).then(function (res) {
      var data = res.data;
      dirty = false;
      app.innerHTML = '';
      var btnSave = h('button', { className: 'primary', type: 'button', text: 'Save services', on: { click: function () {
        btnSave.disabled = true;
        api('PUT', '/services', { sections: data.sections }).then(function () { dirty = false; btnSave.disabled = false; toast('Saved. The Services page updates within a minute.'); }, function (e) { btnSave.disabled = false; fail(e); });
      } } });
      app.appendChild(h('div', { className: 'bar' },
        h('div', { className: 'grow' }, h('h1', { text: 'Services' }),
          h('p', { className: 'muted small' }, 'Add, edit, reorder or remove services on the ', h('a', { href: '/services', target: '_blank', rel: 'noopener', text: 'Services page' }), '. Counts on the page update by themselves.')),
        res.custom ? h('button', { type: 'button', className: 'link', text: 'Undo all changes (back to the original list)', on: { click: function () {
          if (!confirm('Put the Services page back to the original list? Every change made here will be lost.')) return;
          api('DELETE', '/services').then(function () { dirty = false; toast('Back to the original list'); servicesTab(); }, fail);
        } } }) : null,
        h('a', { className: 'btn', href: '/services', target: '_blank', rel: 'noopener', text: 'View page' }),
        btnSave));
      app.appendChild(h('p', { className: 'note', text: 'R B Shah & Associates is a CA firm: under ICAI rules keep its entries factual, with no claims, fees or client names.' }));

      function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var x = arr[i]; arr[i] = arr[j]; arr[j] = x; markDirty(); }

      data.sections.forEach(function (sec, si) {
        var body = h('div', { className: 'svc-body' });
        var count = h('span', { className: 'muted small' });
        var det = h('details', { className: 'svc-sec', open: si === 0 }, h('summary', null, sec.title + ' ', count), body);
        function draw() {
          body.innerHTML = '';
          var n = sec.groups.reduce(function (t, g) { return t + g.items.length; }, 0);
          count.textContent = '(' + n + ' services)';
          sec.groups.forEach(function (g, gi) {
            var items = h('div');
            g.items.forEach(function (it, ii) {
              items.appendChild(h('div', { className: 'item' },
                h('input', { type: 'text', value: it.name, placeholder: 'Service name', 'aria-label': 'Service name', on: { input: function (e) { it.name = e.target.value; markDirty(); } } }),
                h('input', { type: 'text', value: it.desc, placeholder: 'One-line description', 'aria-label': 'Description', on: { input: function (e) { it.desc = e.target.value; markDirty(); } } }),
                h('input', { type: 'text', value: it.href || '', placeholder: 'Link (optional)', title: 'A page on this site, e.g. taxtalk, or https://…', 'aria-label': 'Link', on: { input: function (e) { it.href = e.target.value; markDirty(); } } }),
                h('div', { className: 'acts' },
                  h('button', { type: 'button', className: 'icon', text: '↑', title: 'Move up', on: { click: function () { move(g.items, ii, -1); draw(); } } }),
                  h('button', { type: 'button', className: 'icon', text: '↓', title: 'Move down', on: { click: function () { move(g.items, ii, 1); draw(); } } }),
                  h('button', { type: 'button', className: 'icon danger', text: '×', title: 'Remove this service', on: { click: function () {
                    if (!it.name || confirm('Remove "' + it.name + '"?')) { g.items.splice(ii, 1); markDirty(); draw(); }
                  } } }))));
            });
            body.appendChild(h('div', { className: 'grp' },
              h('div', { className: 'grp-head' },
                h('input', { type: 'text', value: g.title, placeholder: 'Group heading', 'aria-label': 'Group heading', style: 'font-weight:700', on: { input: function (e) { g.title = e.target.value; markDirty(); } } }),
                h('input', { type: 'text', value: g.sub, placeholder: 'Group description (optional)', 'aria-label': 'Group description', on: { input: function (e) { g.sub = e.target.value; markDirty(); } } }),
                h('div', { className: 'acts' },
                  h('button', { type: 'button', className: 'icon', text: '↑', title: 'Move group up', on: { click: function () { move(sec.groups, gi, -1); draw(); } } }),
                  h('button', { type: 'button', className: 'icon', text: '↓', title: 'Move group down', on: { click: function () { move(sec.groups, gi, 1); draw(); } } }),
                  h('button', { type: 'button', className: 'icon danger', text: '×', title: 'Remove this group', on: { click: function () {
                    if (confirm('Remove the group "' + g.title + '" and its ' + g.items.length + ' services?')) { sec.groups.splice(gi, 1); markDirty(); draw(); }
                  } } }))),
              items,
              h('button', { type: 'button', text: '+ Add a service', on: { click: function () { g.items.push({ name: '', desc: '', href: '' }); markDirty(); draw(); } } })));
          });
          body.appendChild(h('button', { type: 'button', text: '+ Add a group', on: { click: function () { sec.groups.push({ title: 'New group', sub: '', open: false, items: [{ name: '', desc: '', href: '' }] }); markDirty(); draw(); } } }));
        }
        draw();
        app.appendChild(det);
      });
    }).catch(fail);
  }

  // =====================================================================
  // Prices
  // =====================================================================
  function pricesTab() {
    var defs = window.RBS_US_PRICE_DEFAULTS;
    api('GET', '/prices').then(function (j) {
      var over = (j.prices && j.prices.usQuote) || {};
      dirty = false;
      app.innerHTML = '';
      if (!defs) { app.appendChild(h('p', { text: 'The US fee estimator is not on the site yet, so there are no prices to set.' })); return; }
      var rows = {};
      var tb = h('tbody');
      Object.keys(defs).forEach(function (k) {
        if (k === 'none') return;
        var d = defs[k].p, cur = over[k] || d;
        var lo = h('input', { type: 'number', min: 0, step: 5, value: cur[0], 'aria-label': 'Low' });
        var hi = h('input', { type: 'number', min: 0, step: 5, value: cur[1], 'aria-label': 'High' });
        var changed = h('span', { className: 'pill', text: 'Changed', hidden: !over[k] });
        function upd() { markDirty(); changed.hidden = Number(lo.value) === d[0] && Number(hi.value) === d[1]; }
        lo.addEventListener('input', upd); hi.addEventListener('input', upd);
        rows[k] = [lo, hi];
        tb.appendChild(h('tr', null,
          h('td', null, defs[k].label, defs[k].each ? h('span', { className: 'muted small', text: ' (each)' }) : null),
          h('td', { className: 'muted small', text: '$' + d[0] + (d[0] === d[1] ? '' : '–$' + d[1]) }),
          h('td', { className: 'num' }, lo), h('td', { className: 'num' }, hi),
          h('td', null, changed, ' ', h('button', { type: 'button', className: 'link', text: 'Reset', on: { click: function () { lo.value = d[0]; hi.value = d[1]; upd(); } } }))));
      });
      var btnSave = h('button', { className: 'primary', type: 'button', text: 'Save prices', on: { click: function () {
        var out = {}, bad = '';
        Object.keys(rows).forEach(function (k) {
          var a = Number(rows[k][0].value), b = Number(rows[k][1].value), d = defs[k].p;
          if (!(a >= 0) || !(b >= 0) || rows[k][0].value === '' || rows[k][1].value === '') bad = bad || defs[k].label;
          else if (b < a) bad = bad || defs[k].label + ' (high is below low)';
          else if (a !== d[0] || b !== d[1]) out[k] = [a, b];
        });
        if (bad) { toast('Check: ' + bad, true); return; }
        btnSave.disabled = true;
        api('PUT', '/prices', { usQuote: out }).then(function () { dirty = false; btnSave.disabled = false; toast('Saved. The estimator uses the new prices within a minute.'); }, function (e) { btnSave.disabled = false; fail(e); });
      } } });
      app.appendChild(h('div', { className: 'bar' },
        h('div', { className: 'grow' }, h('h1', { text: 'Prices: US tax fee estimator' }),
          h('p', { className: 'muted small' }, 'Fee ranges in US dollars shown on the ', h('a', { href: '/us-tax-quote', target: '_blank', rel: 'noopener', text: 'fee estimator' }), '. Use the same figure for low and high to show one fixed fee.')),
        btnSave));
      app.appendChild(h('table', { className: 'list' },
        h('thead', null, h('tr', null, h('th', { text: 'Item' }), h('th', { text: 'Original' }), h('th', { text: 'Low ($)' }), h('th', { text: 'High ($)' }), h('th', { text: '' }))), tb));
    }, fail);
  }

  // ---------- start ----------
  api('GET', '/meta').then(function (j) {
    META = j;
    var t = (location.hash || '#blog').slice(1);
    tabs.forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === t ? 'true' : 'false'); });
    ({ services: servicesTab, prices: pricesTab }[t] || blogList)();
  }, fail);
})();
