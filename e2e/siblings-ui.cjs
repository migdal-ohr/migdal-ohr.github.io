// Siblings across years: badge + filter in the list, chip in the card, sibling from another year opens (year switches),
// families report. Uses existing linked families (read-only). Needs: preview on :4173, user e2e-admin@test.local, E2E_PW.
const { chromium } = require('playwright'); const path = require('path');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({ viewport: { width: 1400, height: 950 }, locale: 'he-IL' })).newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
  await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });

  await p.getByRole('button', { name: 'רשימת תלמידים' }).first().click();
  await p.getByRole('button', { name: 'רשימה' }).click();
  await p.locator('[data-testid=sibling-badge]').first().waitFor({ timeout: 20000 });
  check(true, 'sibling badge shown in the list');
  await p.getByRole('button', { name: /סינון/ }).click();
  await p.getByRole('combobox', { name: 'אחים' }).click(); await p.getByRole('option', { name: 'יש אח אצלנו' }).click();
  await p.waitForTimeout(500);
  const rows = await p.locator('tbody tr').count(); const badges = await p.locator('tbody [data-testid=sibling-badge]').count();
  check(rows > 0 && rows === badges, `filter "יש אח אצלנו" (${rows} rows, all with badge)`);
  await p.screenshot({ path: S + '/siblings-list.png' });

  // open the first one, check the chip and the siblings (some from other years)
  await p.locator('tbody tr td:nth-child(2)').first().click();
  const d = p.getByRole('dialog').first();
  await d.locator('[data-testid=card-siblings-chip]').click();
  await d.locator('[data-testid=sibling-card]').first().waitFor({ timeout: 15000 });
  const n = await d.locator('[data-testid=sibling-card]').count();
  check(n >= 1, `card shows ${n} sibling(s) from all years`);
  await p.screenshot({ path: S + '/siblings-card.png' });
  const other = d.locator('[data-testid=sibling-card]').filter({ hasText: 'שנה״ל' }).first();
  if (await other.count()) {
    const name = (await other.locator('span.font-semibold').innerText()).trim();
    await other.click();
    await p.getByText('זו לא השנה הנוכחית').waitFor({ timeout: 30000 });
    await p.getByRole('dialog').getByText(name.split(' ')[0]).first().waitFor({ timeout: 30000 });
    check(true, `sibling from another year opened (${name}), year switched`);
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: /^חזרה ל/ }).click();
  } else check(true, 'no sibling from another year on this card (skipped)');

  await p.getByRole('button', { name: 'סטטיסטיקות' }).first().click();
  await p.locator('[data-testid=report-families] > button').click();
  await p.getByText('משפחות עם 2 ילדים ומעלה אצלנו').waitFor({ timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.locator('[data-testid=report-families]').screenshot({ path: S + '/siblings-report.png' });
  check(true, 'families report opens');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
