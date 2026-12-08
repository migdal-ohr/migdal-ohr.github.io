// Statistics (closed reports, multi-year data), gallery view, year switch + old-year banner, dark mode.
// Needs: preview on :4173, user e2e-admin@test.local, E2E_PW. Read-only.
const { chromium } = require('playwright'); const path = require('path');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, locale: 'he-IL' })).newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
  await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });
  check(await p.getByRole('button', { name: 'סריקת ספח' }).first().isVisible(), 'scan button on the dashboard');

  await p.getByRole('button', { name: 'רשימת תלמידים' }).first().click();
  await p.getByRole('button', { name: 'תמונות' }).click();
  await p.locator('[data-testid=students-gallery]').waitFor();
  check((await p.locator('[data-testid=students-gallery] > button').count()) > 0, 'gallery shows student cards');
  await p.getByRole('button', { name: 'רשימה' }).click();

  await p.getByRole('button', { name: 'סטטיסטיקות' }).first().click();
  await p.locator('[data-testid=report-years]').waitFor();
  check(!(await p.getByText('נרשמו · התקבלו · למדו').isVisible().catch(() => false)), 'reports are closed until clicked');
  await p.locator('[data-testid=report-years] > button').click();
  await p.getByText('נרשמו · התקבלו · למדו').waitFor({ timeout: 30000 });
  const rows = await p.locator('[data-testid=report-years] table tbody tr').count();
  check(rows >= 5, `multi-year table has ${rows} years`);
  await p.locator('[data-testid=report-builder] > button').click();
  check(await p.getByRole('button', { name: /הורדה לאקסל/ }).isVisible(), 'report builder with Excel export');
  await p.screenshot({ path: S + '/stats-reports.png', fullPage: true });

  await p.getByRole('combobox', { name: 'שנת רישום' }).first().click();
  await p.getByRole('option').filter({ hasNotText: 'נוכחית' }).first().click();
  await p.getByText('זו לא השנה הנוכחית').waitFor({ timeout: 20000 });
  check(true, 'old-year banner shown');
  await p.getByRole('button', { name: /^חזרה ל/ }).click();
  await p.getByText('זו לא השנה הנוכחית').waitFor({ state: 'hidden' });
  check(true, 'back to the current year');

  await p.getByRole('button', { name: 'מצב כהה' }).first().click();
  check(await p.evaluate(() => document.documentElement.classList.contains('dark')), 'dark mode toggles');
  await p.getByRole('button', { name: 'מצב בהיר' }).first().click();

  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
