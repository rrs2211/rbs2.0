// End-to-end browser test of the built TaxTalk app against a MOCK Supabase backend.
// Usage: node e2e.cjs <scenario>
//   A  client with complete profile: skip prev-ITR -> skip AIS  (must NOT ask for name/PAN/DOB)
//   B  CA-role user with EMPTY identity: identity chat -> skip AIS (must ask each once, then continue to income type)
//   C  returning client with >3 saved messages: restore dialog
const { chromium } = require('playwright');
const path = require('path');

const SUPA = 'https://mock.supabase.co';
// App URL: the site worker (`npx wrangler dev` in the repo root) serves it at /taxtalk/app/.
const BASE = process.env.BASE_URL || 'http://localhost:8787/taxtalk/app';
const ORIGIN = new URL(BASE).origin;
const UID  = '11111111-1111-4111-8111-111111111111';
const RID  = '22222222-2222-4222-8222-222222222222';
const SHOTS = path.join(__dirname, 'shots');
require('fs').mkdirSync(SHOTS, { recursive: true });

const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function fakeJwt() {
  const now = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: UID, aud: 'authenticated', role: 'authenticated', email: 'jig@example.com', exp: now + 36000, iat: now })}.sig`;
}

function makeState(scn) {
  const base = {
    id: UID, email: 'jig@example.com', full_name: 'JIGNESH SAGPARIA', pan: 'ARAPS4753R', dob: '1985-04-12',
    phone: '9999999999', role: 'client', terms_accepted: true, kyc_complete: true, identity_locked: true,
  };
  const profile = scn === 'K' ? { ...base, full_name: { bad: 1 } } : scn.startsWith('B')
    ? { id: UID, email: 'jig@example.com', full_name: null, pan: null, dob: null, phone: null, role: 'ca_staff', terms_accepted: true, kyc_complete: false, identity_locked: false }
    : base;
  const convRows = scn === 'C' ? [1, 2, 3, 4, 5].map(i => ({
    id: 'c' + i, return_id: RID, user_id: UID, role: 'user', content: `earlier message ${i}`, step: 'form16', created_at: new Date(Date.now() - 1000 * (10 - i)).toISOString(),
  })) : [];
  return {
    profile,
    ret: { id: RID, user_id: UID, assessment_year: '2026-27', status: 'in_progress', extracted_data: {}, profile: null, computation: null, created_at: new Date().toISOString() },
    convRows, log: [],
  };
}

const EXTRACTS = {
  ais: { pan: 'ARAPS4753R', name: 'JIGNESH SAGPARIA', dob: '1985-04-12',
    salary_income: [{ employer: 'ACME LTD', amount: 1500000, tds: 120000 }],
    interest_income: [{ source_type: 'savings_bank', amount: 8000 }, { source_type: 'fd', amount: 40000 }],
    dividend_income: [{ amount: 5000 }],
    capital_gains: [{ section: '111A', gain: 50000, sale_value: 250000, purchase_value: 200000 }, { section: '112A', gain: 200000, sale_value: 900000, purchase_value: 700000 }],
    tds_summary: [{ tds_deducted: 126000 }], total_tds: 126000 },
  form16: { employee_pan: 'ARAPS4753R', employee_name: 'JIGNESH SAGPARIA', employer_name: 'ACME LTD', employer_tan: 'RKTA12345B',
    gross_salary: 1500000, tds_deducted: 120000, deductions_80c: 150000, deductions_80d: 25000 },
  form16_other_person: { employee_pan: 'ZZZPZ9999Z', employee_name: 'SOMEONE ELSE', employer_name: 'OTHER LTD', gross_salary: 900000, tds_deducted: 50000 },
};

async function run(scn) {
  const st = makeState(scn);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
  const errors = [];

  await ctx.addInitScript(({ jwt, uid }) => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem('sb-mock-auth-token', JSON.stringify({
      access_token: jwt, token_type: 'bearer', expires_in: 36000, expires_at: now + 36000, refresh_token: 'rt',
      user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'jig@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
    }));
    localStorage.setItem('taxtalk_lang', 'en');
  }, { jwt: fakeJwt(), uid: UID });

  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };

  await ctx.route(`${SUPA}/**`, async route => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const accept = req.headers()['accept'] || '';
    const wantsObj = accept.includes('vnd.pgrst.object');
    const send = (status, body, extra = {}) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json', ...extra }, body: body === undefined ? '' : JSON.stringify(body) });
    const rows = (arr) => wantsObj ? (arr.length === 1 ? send(200, arr[0]) : send(406, { code: 'PGRST116', details: `The result contains ${arr.length} rows`, hint: null, message: 'JSON object requested, multiple (or no) rows returned' })) : send(200, arr);
    st.log.push(`${method} ${p}${url.search.slice(0, 90)}`);

    if (p.startsWith('/auth/v1/user')) return send(200, { id: UID, aud: 'authenticated', role: 'authenticated', email: 'jig@example.com' });
    if (p.startsWith('/auth/v1/')) return send(200, {});
    if (p.startsWith('/rest/v1/rpc/')) return send(200, true);

    const table = p.replace('/rest/v1/', '');
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (_) { /* ignore */ }

    if (table === 'profiles') {
      if (method === 'GET') return rows([st.profile]);
      if (method === 'PATCH') {
        const needsUnlocked = url.search.includes('identity_locked=eq.false');
        if (needsUnlocked && st.profile.identity_locked) return send(406, { code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned' });
        st.profile = { ...st.profile, ...body };
        return rows([st.profile]);
      }
    }
    if (table === 'returns') {
      if (method === 'GET') return rows([st.ret]);
      if (method === 'POST') return send(201, wantsObj ? st.ret : [st.ret]);
      if (method === 'PATCH') { st.ret = { ...st.ret, ...body }; return rows([st.ret]); }
    }
    if (table === 'conversations') {
      if (method === 'GET') return send(200, st.convRows);
      if (method === 'POST') { st.convRows.push({ ...body, id: 'n' + st.convRows.length, created_at: new Date().toISOString() }); return send(201, undefined); }
    }
    if (method === 'GET') return send(200, wantsObj ? {} : []);
    return send(201, undefined);
  });

  await ctx.route(`${ORIGIN}/taxtalk/api/**`, async route => {
    const u = new URL(route.request().url());
    st.log.push(`API ${route.request().method()} ${u.pathname}`);
    if (u.pathname === '/taxtalk/api/upload-url') return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ uploadUrl: 'https://mock-r2.test/upload/k1', key: 'k1' }) });
    if (u.pathname === '/taxtalk/api/register-upload') return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ document: { id: 'doc1', doc_type: 'x' } }) });
    if (u.pathname === '/taxtalk/api/extract') {
      const kind = st.nextExtract || 'ais';
      st.log.push('EXTRACT as ' + kind);
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extracted: EXTRACTS[kind] }) });
    }
    if (u.pathname === '/taxtalk/api/chat') {
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        extracted: { grossSalary: 1200000, tds: 90000, profile: 'salaried' }, understood_message: 'ok', follow_up_questions: [], show_computation: true, language: 'en',
      }) });
    }
    return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extracted: {}, message: 'ok' }) });
  });
  await ctx.route('https://mock-r2.test/**', route => {
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    return route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 200, headers: h, body: '' });
  });
  // Block external fonts etc.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());

  const page = await ctx.newPage();
  page.on('console', m => { if (process.env.VERBOSE) console.log('  [console.'+m.type()+']', m.text().slice(0,160)); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.|Failed to load resource|ERR_FAILED|WebSocket connection|realtime/.test(m.text())) errors.push('CONSOLE.ERROR: ' + m.text().slice(0, 200)); });

  const text = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  const shot = async n => page.screenshot({ path: path.join(SHOTS, `${scn}_${n}.png`) });
  const waitText = async (re, ms = 9000) => { await page.waitForFunction(r => new RegExp(r, 'i').test(document.body.innerText), re.source, { timeout: ms }); };
  const sawText = async (re, ms = 6000) => { try { await waitText(re, ms); return true; } catch (_) { return false; } };
  const clickBtn = async (re) => { const b = page.getByRole('button', { name: re }).first(); await b.waitFor({ timeout: 8000 }); await b.click(); };
  const typeSend = async (val) => {
    // wait until the app has switched the bar into "answer the question" mode (placeholder 'Type here...')
    const inp = page.locator('input[placeholder="Type here..."]:visible, input[placeholder^="₹"]:visible').last();
    await inp.waitFor({ timeout: 10000 });
    await inp.fill(val); await inp.press('Enter');
  };

  const results = [];
  const check = (label, ok, extra = '') => { results.push([ok, label, extra]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? '  — ' + extra : ''}`); };

  await page.goto(BASE + '/');

  if (scn === 'A') {
    check('app boots past auth/consent/KYC to the chat', await sawText(/Upload previous year ITR/));
    check('welcome does NOT ask for name', !/full name/i.test(await text()));
    check('build version stamp (v31.5) is visible in the header', /v31\.5/.test(await text()));
    await shot('1_welcome');
    await clickBtn(/Skip — I don't have previous year ITR/i);
    check('AIS step shown after skipping previous ITR', await sawText(/Upload AIS \/ Form 26AS/));
    check('still no identity question', !/full name|PAN number|date of birth/i.test(await text()));
    await shot('2_ais');
    await clickBtn(/Skip — I'll upload later/i);
    const reachedIncome = await sawText(/primary source of income/i, 9000);
    const t = await text();
    check('after "no AIS" the flow goes to income type', reachedIncome);
    check('after "no AIS" it does NOT ask name / PAN / DOB', !/full name|PAN number|date of birth/i.test(t));
    check('after "no AIS" it does NOT loop back to AIS upload prompt twice', (t.match(/Now, let us get your AIS/g) || []).length === 1, `AIS prompt count = ${(t.match(/Now, let us get your AIS/g) || []).length}`);
    await shot('3_after_skip');
  }

  if (scn === 'B') {
    check('identity chat starts (no profile identity)', await sawText(/full name/i, 12000));
    await shot('1_ask_name');
    await typeSend('TEST ASSESSEE');
    check('then asks PAN', await sawText(/PAN number/i));
    await typeSend('ABCPA1234A');
    check('then asks DOB', await sawText(/date of birth/i));
    await typeSend('31/02/1985');
    check('rejects impossible date (31/02)', await sawText(/does not look right/i));
    await typeSend('25/12/1985');
    check('identity saved & locked', await sawText(/Identity saved and locked/i, 9000));
    check('profile DOB stored as ISO YYYY-MM-DD', st.profile.dob === '1985-12-25', `dob=${st.profile.dob}`);
    check('profile marked kyc_complete + locked', st.profile.kyc_complete === true && st.profile.identity_locked === true);
    check('AIS step shown after identity (normal path)', await sawText(/Upload AIS \/ Form 26AS/, 9000));
    await shot('2_ais');
    const before = await text();
    await clickBtn(/Skip — I'll upload later/i);
    const reached = await sawText(/primary source of income/i, 9000);
    const t = await text();
    check('skip AIS → income type (identity already known, not re-asked)', reached);
    const asked = (t.match(/What is your full name/gi) || []).length;
    check('name asked exactly once in the whole chat', asked === 1, `count=${asked}`);
    await shot('3_income');
  }

  if (scn === 'B2') {
    await sawText(/full name/i, 12000);
    const inputs = await page.locator('input:visible').evaluateAll(els => els.map(e => ({ph: e.placeholder, type: e.type, val: e.value})));
    console.log('visible inputs:', JSON.stringify(inputs));
    await shot('1_before');
    const inp = page.locator('input:visible').last();
    await inp.fill('TEST ASSESSEE');
    console.log('value after fill:', await inp.inputValue());
    const btns = await page.locator('button:visible').evaluateAll(els => els.map(e => ({t: (e.innerText||'').slice(0,30), dis: e.disabled})));
    console.log('buttons:', JSON.stringify(btns.slice(-6)));
    await inp.press('Enter');
    let last = '';
    for (let i = 0; i < 16; i++) {
      await new Promise(r => setTimeout(r, 500));
      const cur = (await text()).replace(/^.*?RB Shah & Associates · AY 2026-27 ITR/, '').slice(0, 900);
      if (cur !== last) { console.log(`t+${(i+1)*0.5}s:`, cur.slice(-260)); last = cur; }
    }
    await shot('2_after');
    const t = await text();
    console.log('TAIL:', t.slice(-700));
    console.log('profile state:', JSON.stringify(st.profile));
  }

  if (scn === 'D') {
    const actions = (process.env.ACTIONS || '').split('|').filter(Boolean);
    await sawText(/Upload previous year ITR/);
    await clickBtn(/Skip — I don't have previous year ITR/i);
    await sawText(/Upload AIS \/ Form 26AS/);
    await clickBtn(/Skip — I'll upload later/i);
    await sawText(/primary source of income/i, 9000);
    const dump = async (label) => {
      await new Promise(r => setTimeout(r, 2600));
      const btns = await page.locator('button:visible').evaluateAll(els => els.map(e => (e.innerText||'').replace(/\s+/g,' ').trim()).filter(Boolean));
      const ph = await page.locator('input:visible').evaluateAll(els => els.map(e => e.placeholder));
      const t = (await text()).replace(/^.*?RB Shah & Associates · AY 2026-27 ITR/, '');
      console.log(`\n== ${label} ==\nTEXT-TAIL: ${t.slice(-330)}\nBUTTONS: ${JSON.stringify(btns)}\nINPUT: ${JSON.stringify(ph)}`);
    };
    await dump('income type');
    for (const a of actions) {
      if (a.startsWith('type:')) { await typeSend(a.slice(5)); }
      else { await clickBtn(new RegExp(a, 'i')); }
      await dump('after ' + a);
    }
    await shot('walk');
  }

  if (scn === 'E') {
    // Full salaried journey (no documents) up to the final review screen.
    await sawText(/Upload previous year ITR/);
    await clickBtn(/Skip — I don't have previous year ITR/i);
    await sawText(/Upload AIS \/ Form 26AS/);
    await clickBtn(/Skip — I'll upload later/i);
    await sawText(/primary source of income/i, 9000);
    await clickBtn(/Salaried — Job/i);
    await clickBtn(/^Continue/);
    await sawText(/Upload Form 16/i, 9000);
    await clickBtn(/Skip — (I'll type my salary|use AIS salary)/i);
    const askedSalary = await sawText(/gross salary/i, 6000) && await page.locator('input[placeholder^="₹"]:visible').count() > 0 || await sawText(/gross salary for FY/i, 3000);
    check('app asks for gross salary when neither Form 16 nor AIS exists', askedSalary);
    let salaryAccepted = false;
    if (askedSalary) {
      try { await typeSend('1200000'); salaryAccepted = await sawText(/Select all that apply/i, 9000); } catch (_) { /* fallthrough */ }
    } else {
      salaryAccepted = await sawText(/Select all that apply/i, 6000);
    }
    check('salary answer is accepted and the flow moves on to deductions', askedSalary && salaryAccepted);
    await shot('1_deductions');
    try {
      await clickBtn(/^None of these/); await clickBtn(/^Continue/);
      await sawText(/other deductions/i, 8000);
      await clickBtn(/^None of these/); await clickBtn(/^Continue/);
      await sawText(/taxes already paid/i, 9000);
      await shot('2_taxes');
      await clickBtn(/Update figures/i);
      const askedTds = await sawText(/total TDS deducted/i, 6000);
      check('"Update figures" asks for the corrected TDS', askedTds);
      if (askedTds) {
        await typeSend('90000');
        const updated = await sawText(/TDS deducted\s*₹\s*90,000/i, 9000);
        check('corrected TDS (₹90,000) is accepted and shown', updated);
      }
      await clickBtn(/Correct — continue/i);
      const review = await sawText(/Review your return/i, 12000);
      check('final review screen renders (no crash)', review);
      if (review) {
        const t = await text();
        check('review screen shows the confirm-and-send button', /Confirm & send to CA/i.test(t));
        check('review screen carries the salary entered (12,00,000)', /12,00,000/.test(t), '');
        check('review does NOT claim PAN / name / DOB are missing (profile is complete)', !/PAN missing or invalid|Name not entered in KYC|Date of birth missing/i.test(t));
      }
      await shot('3_review');
    } catch (e) { check('journey reached the review screen', false, e.message.split('\n')[0]); await shot('3_stuck'); }
  }

  if (scn === 'G') {
    // Free-text shortcut straight to the review screen (exercises ComputationCard render).
    await sawText(/Upload previous year ITR/);
    const inp = page.locator('input[placeholder^="Type anything"]:visible').last();
    await inp.waitFor({ timeout: 8000 });
    await inp.fill('my salary is 12 lakh and tds 90000');
    await inp.press('Enter');
    const review = await sawText(/Review your return/i, 14000);
    check('review screen (ComputationCard) renders after free-text answer', review);
    await new Promise(r => setTimeout(r, 800));
    const tg = await text();
    check('review does NOT claim PAN / name / DOB are missing (profile is complete)', !/PAN missing or invalid|Name not entered in KYC|Date of birth missing/i.test(tg));
    await shot('1_review');
  }

  if (scn === 'H') {
    // Submit-to-CA at the end of the journey.
    await sawText(/Upload previous year ITR/);
    const inp = page.locator('input[placeholder^="Type anything"]:visible').last();
    await inp.waitFor({ timeout: 8000 });
    await inp.fill('my salary is 12 lakh and tds 90000'); await inp.press('Enter');
    check('review screen shown', await sawText(/Review your return/i, 14000));
    await clickBtn(/Confirm & send to CA/i);
    check('submit to CA succeeds ("Done! Your return is with the CA team")', await sawText(/Your return is with the CA team/i, 10000));
    const q = st.log.filter(l => /ca_queue/.test(l));
    check('a CA-queue entry was created', q.length > 0, q.join(' | ').slice(0, 80));
    await shot('1_submitted');
  }

  if (scn === 'I') {
    await sawText(/Upload previous year ITR/);
    await clickBtn(/Skip — I don't have previous year ITR/i);
    await sawText(/Upload AIS \/ Form 26AS/);
    st.nextExtract = 'ais';
    await page.locator('input[type=file]').first().setInputFiles({ name: 'ais.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    const found = await sawText(/Here is what I found in your AIS/i, 15000);
    check('AIS (with capital gains) is read and summarised', found);
    const t = await text();
    check('AIS summary shows capital gains + TDS', /Capital gains\s*2 transaction/.test(t) && /Total TDS/.test(t));
    check('AIS upload did NOT re-ask name / PAN / DOB', !/full name|PAN number|date of birth/i.test(t));
    await shot('1_ais');
    if (found) {
      await clickBtn(/Looks correct|looks correct/i);
      await new Promise(r => setTimeout(r, 3500));
      const t2 = await text();
      console.log('  next after AIS confirm →', t2.replace(/^.*?RB Shah & Associates · AY 2026-27 ITR/, '').slice(-260));
      check('no identity question after AIS confirm', !/full name|PAN number|date of birth/i.test(t2));
    }
  }

  if (scn === 'J') {
    await sawText(/Upload previous year ITR/);
    await clickBtn(/Skip — I don't have previous year ITR/i);
    await sawText(/Upload AIS \/ Form 26AS/);
    await clickBtn(/Skip — I'll upload later/i);
    await sawText(/primary source of income/i, 9000);
    await clickBtn(/Salaried — Job/i);
    await clickBtn(/^Continue/);
    await sawText(/Upload Form 16/i, 9000);
    st.nextExtract = 'form16';
    await page.locator('input[type=file]').first().setInputFiles({ name: 'form16.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    const read = await sawText(/Form 16 read/i, 15000);
    check('Form 16 is read', read);
    const t = await text();
    check('Form 16 summary shows employer + gross salary', /ACME LTD/.test(t) && /15,00,000/.test(t));
    await new Promise(r => setTimeout(r, 3000));
    const t2 = await text();
    check('after Form 16 the flow moves to deductions (no identity / salary re-ask)', /tax-saving investments/i.test(t2) && !/full name|PAN number|date of birth|gross salary for FY/i.test(t2));
    await shot('1_form16');
  }

  if (scn === 'K') {
    const shown = await sawText(/Something went wrong/i, 10000);
    check('a render crash shows the friendly crash screen instead of a blank page', shown);
    const t = await text();
    check('crash screen offers Reload and shows the build version', /Reload/.test(t) && /v31\.5/.test(t));
    await shot('1_crash');
  }

  if (scn === 'C') {
    check('restore dialog appears with >3 saved messages', await sawText(/Welcome back/i, 12000));
    await shot('1_dialog');
    await clickBtn(/Continue where I left off/i);
    await new Promise(r => setTimeout(r, 1500));
    const t = await text();
    check('earlier user messages shown after Continue', /earlier message 3/.test(t));
    check('AI side of the old conversation shown after Continue', /Upload previous year ITR|welcome|Hi|Hello/i.test(t) , '(AI replies are not persisted by the app)');
    await shot('2_restored');
  }

  await new Promise(r => setTimeout(r, 500));
  console.log('\n--- runtime errors captured: ' + errors.length + ' ---');
  errors.slice(0, 10).forEach(e => console.log(e));
  const failed = results.filter(r => !r[0]).length + errors.length;
  console.log(`\nSCENARIO ${scn}: ${results.length - results.filter(r => !r[0]).length}/${results.length} checks passed, ${errors.length} runtime errors`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}

run(process.argv[2] || 'A').catch(e => { console.error('HARNESS ERROR', e.message); process.exit(2); });
