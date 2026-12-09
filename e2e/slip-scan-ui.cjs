// ID-appendix scan → sibling cards. Uses the fake appendix in fixtures (made-up people, stamped "דוגמה לבדיקה").
// Needs: preview on :4173, user e2e-admin@test.local, E2E_PW. Cleans up the students it creates.
const { chromium } = require('playwright'); const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
const sb = createClient(process.env.VITE_SUPABASE_URL || 'https://uibnnfcneqlpghinljpz.supabase.co', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_0lAO8fG6IwtB4I1Ojq3LHQ_2sSD8cHX', { auth: { persistSession: false } });
const KIDS = ['314159260', '271828188', '161803390', '141421354', '173205089', '223606799', '264575135'];
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const { error: le } = await sb.auth.signInWithPassword({ email: 'e2e-admin@test.local', password: process.env.E2E_PW }); if (le) throw le;
  const cleanup = async () => { await sb.from('students').delete().in('id_number', KIDS); await sb.from('students').delete().eq('last_name', 'כהן-טסט'); await sb.from('potentials').delete().eq('last_name', 'כהן-טסט'); };
  await cleanup();
  // the base student: Menachem (grade ח׳) with the family's phones already filled in
  const { data: ins, error: ie } = await sb.rpc('insert_students', { p_rows: { firstName: 'מנחם', lastName: 'כהן-טסט', studentId: '141421354', grade: 8, registrationTrack: 'metivta', stage: 'leads', fatherName: 'יוסף', fatherPhone: '0501234567', motherPhone: '0527654321', details: { hmo: 'maccabi' } } });
  if (ie) throw ie;
  const baseId = ins[0].id;

  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1300, height: 950 }, locale: 'he-IL' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
  await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });
  await p.keyboard.press('Control+k'); await p.getByRole('textbox', { name: 'חיפוש מהיר' }).fill('מנחם כהן-טסט'); await p.waitForTimeout(800); await p.keyboard.press('Enter');
  await p.getByText('פרטי קשר').waitFor();
  const d = p.getByRole('dialog').first();
  await d.getByRole('tab', { name: 'עוד' }).click();
  await d.getByRole('button', { name: /הוספת כל האחים מספח/ }).click();
  const sd = p.getByRole('dialog', { name: /סריקת ספח/ });
  await sd.locator('[data-testid=slip-file]').setInputFiles(path.join(__dirname, 'fixtures', 'fake-id-slip.jpg'));
  await sd.locator('[data-testid=slip-row]').first().waitFor({ timeout: 120000 }).catch(async (e) => { await p.screenshot({ path: S + '/slip-fail.png' }); console.log('page errors', errs); await cleanup(); throw e; });
  const rows = await sd.locator('[data-testid=slip-row]').count();
  check(rows === 7, `all 7 children read (got ${rows})`);
  check(await sd.getByText('זה התלמיד הנוכחי').isVisible(), 'the base student is recognised and not duplicated');
  await p.screenshot({ path: S + '/slip-review.png' });
  const btn = sd.locator('[data-testid=slip-create]');
  const label = await btn.innerText();
  // School year תשפ"ז: born 2011 boy (י׳) and 2013 girl (ח׳) are offered; 2003 finished school;
  // 2015 girl (ו׳, girls start at ז׳), 2019 and 2021 are too young — kept as younger siblings.
  check(/יצירת 2 כרטיסים/.test(label), `2 children of school age suggested (${label.trim()})`);
  check(/3 אחים קטנים/.test(await sd.locator('[data-testid=slip-young]').innerText()), '3 younger siblings will be kept');
  await btn.click();
  await p.getByText(/נוצרו 2 כרטיסים/).waitFor({ timeout: 30000 });
  check(true, 'cards created');
  const { data: made } = await sb.from('students').select('first_name, grade, track, father_phone, mother_phone, details, school_year_id').in('id_number', ['271828188', '161803390', '173205089']);
  const by = Object.fromEntries((made ?? []).map((m) => [m.first_name, m]));
  check(by['נחמיה']?.track === 'yeshiva_ketana', `boy in grade ${by['נחמיה']?.grade} → ישיבה קטנה`);
  check(by['שירה']?.track === 'afikei_or' && !by['הדסה'], 'girl in ח׳ → אפיקי אור; girl in ו׳ not registered yet');
  check(by['שירה']?.father_phone === '0501234567' && by['שירה']?.mother_phone === '0527654321', 'family phones copied from the sibling');
  check(by['שירה']?.details?.hmo === 'maccabi', 'health fund copied from the sibling');
  const { data: base } = await sb.from('students').select('details').eq('id', baseId).single();
  check(!!base.details.familyGroup && (made ?? []).every((m) => m.details.familyGroup === base.details.familyGroup), 'all siblings in one family group');
  check(base.details.fatherIdNumber === '123456782' && base.details.address, 'missing details filled on the base card from the appendix');
  const { data: young } = await sb.from('potentials').select('full_name, gender, family_group').eq('last_name', 'כהן-טסט');
  check((young ?? []).length === 3 && young.every((y) => y.family_group === base.details.familyGroup), `younger siblings kept as potentials of the family (${(young ?? []).map((y) => y.full_name).join(', ')})`);
  // the card shows the 3 new siblings and the 2 little ones
  await d.getByRole('tab', { name: 'עוד' }).click().catch(() => {});
  await d.locator('[data-testid=sibling-card]').first().waitFor({ timeout: 15000 });
  check((await d.locator('[data-testid=sibling-card]').count()) === 2, 'card lists the 2 siblings');
  check(await d.getByText('אחים קטנים (מהספח').isVisible(), 'card lists the younger siblings');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await d.getByRole('tab', { name: 'עוד' }).click().catch(() => {});
  await p.waitForTimeout(1500); await p.screenshot({ path: S + '/slip-siblings.png' });
  await b.close();
  await cleanup();
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.error(e); process.exit(1); });
