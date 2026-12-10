// v3.12: "siblings on the way" campaign + personal link, parents' form with ID-appendix photo, dropout risk, forecast.
// Uses made-up families (last names ending in "-טסט") and the fake appendix in fixtures; cleans up everything it creates.
// Needs: preview on :4173, user e2e-admin@test.local, E2E_PW.
const { chromium } = require('playwright'); const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
const sb = createClient(process.env.VITE_SUPABASE_URL || 'https://uibnnfcneqlpghinljpz.supabase.co', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_0lAO8fG6IwtB4I1Ojq3LHQ_2sSD8cHX', { auth: { persistSession: false } });
const NAMES = ['לוי-טסט', 'כהן-טסט'];
const KIDS = ['314159260', '271828188', '161803390', '141421354', '173205089', '223606799', '264575135'];
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const { error: le } = await sb.auth.signInWithPassword({ email: 'e2e-admin@test.local', password: process.env.E2E_PW }); if (le) throw le;
  const cleanup = async () => {
    const { data: st } = await sb.from('students').select('id, files').or(NAMES.map((n) => `last_name.eq.${n}`).join(',') + `,id_number.in.(${KIDS.join(',')})`);
    const ids = (st ?? []).map((s) => s.id);
    const paths = (st ?? []).flatMap((s) => Object.values(s.files ?? {}).flat().map((f) => f.path)).filter((p) => p?.startsWith('public/'));
    if (paths.length) await sb.storage.from('student-docs').remove(paths);
    if (ids.length) {
      await sb.from('sibling_campaign').delete().in('family_key', ids);
      await sb.from('students').delete().in('id', ids);
    }
    await sb.from('potentials').delete().in('last_name', NAMES);
    return ids;
  };
  await cleanup();
  const { data: years } = await sb.from('school_years').select('id, name, is_current, starts_on').order('starts_on');
  const cur = years.find((y) => y.is_current); const old = years.filter((y) => y.starts_on && y.starts_on < cur.starts_on).slice(-4)[0];

  // an older brother who studied with us a few years ago (a big family)
  const { data: oldKid, error: oe } = await sb.from('students').insert({
    school_year_id: old.id, first_name: 'אהרון', last_name: 'לוי-טסט', birth_date: '2012-03-01', grade: 9, track: 'yeshiva_ketana', stage: 'complete',
    father_name: 'שמעון', father_phone: '0501112233', mother_name: 'רחל', mother_phone: '0521112233', city: 'מגדל העמק',
    details: { outcome: 'studying', siblingsCount: 5, fatherIdNumber: '123456782' },
  }).select('id').single();
  if (oe) throw oe;

  // a hesitating family that asked for a new date → at risk (no time-based timers needed)
  const { error: re2 } = await sb.rpc('insert_students', { p_rows: [
    { firstName: 'נחום', lastName: 'כהן-טסט', grade: 8, stage: 'persuasion', hesitationReason: 'מרחק', rsvpStatus: 'reschedule_requested', fatherPhone: '0507770003' },
  ] });
  if (re2) throw re2;

  const b = await chromium.launch();
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1300, height: 950 }, locale: 'he-IL' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
  await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });

  // ---- dropout risk on the dashboard
  await p.locator('[data-testid=risk-panel]').waitFor({ timeout: 20000 }).catch(() => {});
  const riskRows = await p.locator('[data-testid=risk-row]').count();
  check(riskRows > 0, `risk panel on the dashboard (${riskRows} shown)`);
  if (riskRows) await p.locator('[data-testid=risk-panel]').screenshot({ path: S + '/risk-dashboard.png' });

  // ---- risk filter in the list
  await p.getByRole('button', { name: 'רשימת תלמידים' }).first().click();
  await p.getByRole('button', { name: 'רשימה' }).click();
  await p.getByRole('button', { name: /סינון/ }).click();
  await p.getByRole('combobox', { name: 'סיכון נשירה' }).click(); await p.getByRole('option', { name: 'סיכון בינוני ומעלה' }).click();
  await p.waitForTimeout(800);
  const rows = await p.locator('tbody tr').count(); const badges = await p.locator('tbody [data-testid=risk-badge]').count();
  check(rows > 0 && rows === badges, `risk filter: ${rows} rows, all with a risk badge`);
  await p.locator('tbody tr td:nth-child(2)').first().click();
  check(await p.getByRole('dialog').locator('[data-testid=card-risk-chip]').count() === 1, 'risk chip on the card');
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: /נקה/ }).first().click().catch(() => {});

  // ---- siblings campaign
  await p.getByRole('button', { name: 'אחים בדרך' }).first().click();
  await p.locator('[data-testid=campaign-row]').first().waitFor({ timeout: 40000 });
  check(true, 'campaign list loads');
  await p.screenshot({ path: S + '/campaign.png' });
  await p.getByRole('combobox', { name: 'עדיפות' }).click(); await p.getByRole('option', { name: 'כל העדיפויות' }).click();
  await p.getByRole('combobox', { name: 'סטטוס' }).first().click(); await p.getByRole('option', { name: 'כל הסטטוסים' }).click();
  await p.getByPlaceholder('חיפוש משפחה').fill('לוי-טסט');
  const row = p.locator('[data-testid=campaign-row]').filter({ hasText: 'לוי-טסט' });
  await row.waitFor({ timeout: 10000 });
  check(await row.count() === 1, 'test family is on the campaign list');
  await row.getByRole('combobox', { name: 'סטטוס פנייה' }).click(); await p.getByRole('option', { name: 'לא עונים' }).click();
  await p.waitForTimeout(1000);
  const { data: cs } = await sb.from('sibling_campaign').select('status').eq('family_key', oldKid.id).eq('school_year_id', cur.id);
  check(cs?.[0]?.status === 'no_answer', 'status saved');

  // ---- personal link → parents register the younger brother themselves
  const { data: token, error: te } = await sb.rpc('create_family_invite', { p_key: oldKid.id }); if (te) throw te;
  const pub = await (await b.newContext({ viewport: { width: 420, height: 900 }, locale: 'he-IL', isMobile: true })).newPage();
  pub.on('pageerror', (e) => errs.push(e.message));
  await pub.goto(`${BASE}/register?f=${token}`);
  await pub.locator('[data-testid=register-family]').waitFor({ timeout: 20000 });
  check((await pub.locator('[data-testid=register-family]').innerText()).includes('לוי-טסט'), 'personal link recognises the family');
  await pub.locator('input[name=firstName]').fill('בנימין');
  await pub.getByRole('combobox', { name: 'בן / בת' }).click(); await pub.getByRole('option', { name: 'בן', exact: true }).click();
  await pub.getByRole('combobox', { name: 'כיתה' }).click(); await pub.getByRole('option', { name: 'כיתה ו׳' }).click();
  await pub.screenshot({ path: S + '/register-family.png', fullPage: true });
  await pub.getByRole('button', { name: 'שליחת פרטים' }).click();
  await pub.locator('[data-testid=register-done]').waitFor({ timeout: 20000 });
  const { data: ben } = await sb.from('students').select('id, school_year_id, source, father_phone, details').eq('last_name', 'לוי-טסט').eq('first_name', 'בנימין');
  check(ben?.length === 1 && ben[0].school_year_id === cur.id && ben[0].source === 'sibling_invite' && ben[0].father_phone === '0501112233' && ben[0].details?.familyGroup === oldKid.id,
    'registered through the link: current year, linked to the family, phones taken from the family');

  // the family moves to "registered this year"
  await p.reload(); await p.getByRole('button', { name: 'אחים בדרך' }).first().click();
  await p.locator('[data-testid=campaign-row]').first().waitFor({ timeout: 40000 });
  await p.getByText(/אחים שכבר נרשמו השנה/).click();
  check(await p.getByText('משפחת לוי-טסט').count() > 0, 'family shown under "already registered this year"');

  // ---- public form with an ID-appendix photo (made-up family)
  const pub2 = await (await b.newContext({ viewport: { width: 420, height: 900 }, locale: 'he-IL', isMobile: true })).newPage();
  pub2.on('pageerror', (e) => errs.push(e.message));
  await pub2.goto(`${BASE}/register`);
  await pub2.locator('[data-testid=register-slip-input]').setInputFiles(path.join(__dirname, 'fixtures', 'fake-id-slip.jpg'));
  await pub2.getByText('מי נרשם/ת?').waitFor({ timeout: 150000 });
  const chips = pub2.locator('[data-testid=register-slip] button.rounded-full');
  check(await chips.count() >= 1, `appendix read: ${await chips.count()} children of registration age`);
  check(await pub2.locator('[data-testid=register-young]').count() === 1, 'younger siblings noted');
  await chips.first().click();
  const first = await pub2.locator('input[name=firstName]').inputValue();
  check(!!first && !!(await pub2.locator('input[name=fatherIdNumber]').inputValue()), `form filled from the photo (${first})`);
  await pub2.locator('input[name=fatherPhone]').fill('0501234567');
  await pub2.screenshot({ path: S + '/register-slip.png', fullPage: true });
  await pub2.getByRole('button', { name: 'שליחת פרטים' }).click();
  await pub2.locator('[data-testid=register-done]').waitFor({ timeout: 20000 });
  const { data: reg } = await sb.from('students').select('id, files, details').eq('first_name', first).eq('last_name', 'כהן-טסט').eq('school_year_id', cur.id);
  const filePath = reg?.[0]?.files?.id_card?.[0]?.path;
  check(!!filePath && filePath.startsWith('public/'), 'the appendix photo is attached to the new student');
  const { data: url } = await sb.storage.from('student-docs').createSignedUrl(filePath ?? 'x', 60);
  check(!!url?.signedUrl, 'staff can open the photo');
  const { data: young } = await sb.from('potentials').select('full_name, family_group').eq('last_name', 'כהן-טסט');
  check((young ?? []).length >= 1 && young.every((y) => y.family_group === (reg[0].details.familyGroup)), `younger siblings kept for later (${(young ?? []).length})`);

  // ---- forecast
  await p.getByRole('button', { name: 'סטטיסטיקות' }).first().click();
  await p.locator('[data-testid=report-forecast] > button').click();
  await p.locator('[data-testid=forecast-kpis]').waitFor({ timeout: 40000 });
  await p.waitForTimeout(1200);
  check((await p.locator('[data-testid=forecast-kpis]').innerText()).includes('צפי נרשמים'), 'forecast report shows the expected numbers');
  await p.locator('[data-testid=report-forecast]').screenshot({ path: S + '/forecast.png' });

  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  const removed = await cleanup();
  await sb.from('family_invites').delete().eq('family_key', oldKid.id);
  console.log('cleanup: removed', removed.length, 'test students');
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
