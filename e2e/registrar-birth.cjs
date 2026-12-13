// v3.17: registration forms print the birth date (also on the landscape "ברלינר" form), birth country defaults to ישראל,
// and the registrar name comes from the setting in ניהול מערכת ← טפסים (not the user who prints).
// Needs: preview on :4173, user e2e-admin@test.local, E2E_PW.
const { chromium } = require('playwright'); const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
const sb = createClient(process.env.VITE_SUPABASE_URL || 'https://uibnnfcneqlpghinljpz.supabase.co', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_0lAO8fG6IwtB4I1Ojq3LHQ_2sSD8cHX', { auth: { persistSession: false } });
const LAST = 'לידה-טסט';
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const { error: le } = await sb.auth.signInWithPassword({ email: 'e2e-admin@test.local', password: process.env.E2E_PW }); if (le) throw le;
  const cleanup = async () => { const { data } = await sb.from('students').select('id').eq('last_name', LAST); if (data?.length) await sb.from('students').delete().in('id', data.map((x) => x.id)); };
  await cleanup();
  const { data: set } = await sb.from('app_settings').select('value').eq('key', 'print_forms').single();
  const expected = set?.value?.registrar;
  const { error: ie } = await sb.rpc('insert_students', { p_rows: [{ firstName: 'שגיא', lastName: LAST, grade: 7, registrationTrack: 'metivta', birthDate: '2014-05-03', city: 'עפולה' }] });
  if (ie) throw ie;
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'he-IL' })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
    await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });
    await p.getByRole('button', { name: /חיפוש מהיר/ }).click(); await p.keyboard.type(`שגיא ${LAST}`); await p.waitForTimeout(800); await p.keyboard.press('Enter');
    const card = p.getByRole('dialog'); await card.waitFor();
    await card.getByRole('tab').nth(3).click(); await p.waitForTimeout(300);
    check(/ארץ לידה\s*ישראל/.test(await card.innerText()), 'card shows ארץ לידה = ישראל when nothing was entered');
    await card.getByRole('button', { name: 'טפסים והדפסה' }).click();
    const dlg = p.getByRole('dialog', { name: /טפסים והדפסה/ });
    await dlg.getByRole('checkbox', { name: /טופס ברלינר/ }).click();
    const fr = p.frameLocator('[data-testid="forms-preview"]');
    await fr.locator('section.page').first().waitFor({ timeout: 20000 });
    const txt = (await fr.locator('body').innerText()).replace(/\s+/g, ' ');
    check(/תאריך לידה 03\.05\.2014/.test(txt), 'berliner form prints the birth date');
    check(txt.indexOf('תאריך לידה') < txt.indexOf('ארץ לידה') && /ארץ לידה ישראל/.test(txt), 'birth date before country; country = ישראל');
    check(!!expected && txt.includes(`שם הרשם ${expected}`) && !txt.includes('E2E Admin'), `registrar printed from the setting (${expected}), not the user who prints`);
    await p.screenshot({ path: S + '/berliner-birth.png' });
    await dlg.getByRole('checkbox', { name: /טופס ברלינר/ }).click();
    await dlg.getByRole('checkbox', { name: /^טופס רישום/ }).first().click();
    await fr.locator('section.page').first().waitFor({ timeout: 20000 });
    const txt2 = (await fr.locator('body').innerText()).replace(/\s+/g, ' ');
    check(txt2.includes(`נרשם ע״י ${expected}`) && /ארץ לידה ישראל/.test(txt2), 'registration form: registrar + country');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.goto(BASE + '/#admin'); await p.getByRole('tab', { name: /טפסים/ }).click();
    check((await p.getByLabel('שם הרשם בטפסים').inputValue()) === expected, 'admin → forms shows the registrar setting');
    await p.locator('[data-testid=forms-registrar]').screenshot({ path: S + '/forms-registrar.png' });
    check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { console.log('FAIL exception', e.message); ok = false; await p.screenshot({ path: S + '/registrar-fail.png' }).catch(() => {}); }
  finally { await b.close(); await cleanup(); }
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})();
