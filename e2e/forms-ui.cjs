// Forms: kits, preview, PDF, Word, bulk from list, admin texts, school picker, photos in list.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const { execSync } = require('child_process');
const { createClient } = require('@supabase/supabase-js');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173'; const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'forms-'));
(async () => {
  const sb = createClient(process.env.SB_URL, process.env.SB_KEY, { auth: { persistSession: false } });
  await sb.auth.signInWithPassword({ email: 'e2e-admin@test.local', password: process.env.E2E_PW });
  const { data: fx } = await sb.rpc('insert_students', { p_rows: [
    { firstName: 'בדיקה', lastName: 'טפסים', grade: 8, registrationTrack: 'metivta', studentId: '000000018', city: 'מגדל העמק', fatherName: 'אבי טפסים', fatherPhone: '0520000001', motherName: 'רחל טפסים', motherPhone: '0540000002', familyStatus: 'married' },
    { firstName: 'בדיקה', lastName: 'טפסים שני', grade: 8, registrationTrack: 'metivta', city: 'טבריה' }] });
  const ids = fx.map((r) => r.id);
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); };
  const open = async (email) => { const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'he-IL', acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill(email); await p.getByLabel('סיסמה').fill(process.env.E2E_PW); await p.getByRole('button', { name: 'כניסה' }).click();
    await p.getByRole('button', { name: /לוח בקרה/ }).first().waitFor({ timeout: 30000 }); await p.waitForTimeout(1500); return p; };
  const p = await open('e2e-manager@test.local');
  const openCard = async (q) => { await p.getByRole('button', { name: /חיפוש מהיר/ }).click(); await p.keyboard.type(q); await p.waitForTimeout(700); await p.keyboard.press('Enter'); await p.getByRole('dialog').waitFor(); };
  await openCard('בדיקה טפסים');
  await p.getByRole('dialog').getByRole('button', { name: 'טפסים והדפסה' }).click();
  const dlg = p.getByRole('dialog', { name: /טפסים והדפסה/ });
  await dlg.getByRole('button', { name: /ערכה חד־צדדית/ }).click();
  const frame = p.frameLocator('[data-testid="forms-preview"]');
  await frame.locator('section.page').nth(7).waitFor({ timeout: 20000 });
  ok('single-sided kit: 8 pages in preview', (await frame.locator('section.page').count()) === 8);
  ok('preview filled with the student name', await frame.getByText('בדיקה טפסים').first().isVisible());
  await p.screenshot({ path: S + '/forms-01-kit.png' });
  const [pdf] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), dlg.getByRole('button', { name: 'PDF' }).click()]);
  const pdfPath = path.join(TMP, 'a.pdf'); await pdf.saveAs(pdfPath);
  const pages = Number(execSync(`pdfinfo "${pdfPath}"`).toString().match(/Pages:\s+(\d+)/)[1]);
  ok('PDF downloaded with 8 pages', pages === 8, `${pages} · ${pdf.suggestedFilename()}`);
  const [doc] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), dlg.getByRole('button', { name: 'Word' }).click()]);
  const docTxt = fs.readFileSync(await doc.path(), 'utf8');
  ok('Word file has the student and the editable forms', docTxt.includes('בדיקה טפסים') && docTxt.includes('מסמכים דרושים'), doc.suggestedFilename());
  ok('Word skips the official ministry forms', !docTxt.includes('consent-1'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  // the list: photos + bulk letters
  await p.goto(BASE + '/#students'); await p.getByRole('heading', { name: /רשימת תלמידים|תלמידים/ }).first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(2500);
  const photos = await p.locator('tbody img').count();
  ok('student photos appear in the list', photos > 0, `${photos} photos`);
  await p.screenshot({ path: S + '/forms-02-list.png' });
  await p.getByRole('checkbox', { name: 'בחר בדיקה טפסים', exact: true }).click();
  await p.getByRole('checkbox', { name: 'בחר בדיקה טפסים שני' }).click();
  await p.getByRole('button', { name: 'טפסים והדפסה' }).click();
  const dlg2 = p.getByRole('dialog', { name: /טפסים והדפסה/ });
  await dlg2.getByRole('checkbox', { name: 'מכתב קבלה (מתיבתא)' }).click();
  await p.frameLocator('[data-testid="forms-preview"]').locator('section.page').first().waitFor();
  const [pdf2] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), dlg2.getByRole('button', { name: 'PDF' }).click()]);
  const p2 = path.join(TMP, 'b.pdf'); await pdf2.saveAs(p2);
  ok('bulk: one letter per selected student', /Pages:\s+2/.test(execSync(`pdfinfo "${p2}"`).toString()), pdf2.suggestedFilename());
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  // admin edits the acceptance letter text
  const a = await open('e2e-admin@test.local');
  await a.getByRole('button', { name: /ניהול מערכת/ }).click(); await a.getByRole('tab', { name: /טפסים/ }).click();
  const body = a.getByLabel('תוכן המכתב');
  await body.fill((await body.inputValue()) + '\nשורת בדיקה אוטומטית');
  await a.getByRole('button', { name: 'שמירה', exact: true }).click(); await a.getByText(/נשמר/).first().waitFor({ timeout: 15000 });
  await a.screenshot({ path: S + '/forms-03-admin.png' });
  await p.reload(); await p.getByRole('button', { name: /לוח בקרה/ }).first().waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
  await openCard('בדיקה טפסים'); await p.getByRole('dialog').getByRole('button', { name: 'טפסים והדפסה' }).click();
  await p.getByRole('dialog', { name: /טפסים והדפסה/ }).getByRole('checkbox', { name: 'מכתב קבלה (מתיבתא)' }).click();
  ok('edited text appears in the letter', await p.frameLocator('[data-testid="forms-preview"]').getByText('שורת בדיקה אוטומטית').first().waitFor({ timeout: 15000 }).then(() => true, () => false));
  await a.getByRole('button', { name: /חזרה לנוסח המקורי/ }).click(); await a.waitForTimeout(1500);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  // school picker in the student form
  await openCard('בדיקה טפסים'); await p.getByRole('dialog').getByRole('button', { name: /עריכה|ערוך/ }).click();
  const form = p.getByRole('dialog'); await form.getByRole('tab', { name: /רישום ומסמכים/ }).click();
  await form.getByRole('combobox', { name: 'בית ספר קודם' }).click();
  await p.getByLabel('חיפוש בית ספר').fill('נחליאל'); await p.waitForTimeout(800); await p.screenshot({ path: S + '/forms-04-school.png' });
  await p.getByRole('option', { name: /נחליאל \(בנות\)/ }).click();
  await p.screenshot({ path: S + '/forms-04-school.png' });
  await p.waitForTimeout(800); await form.getByRole('button', { name: 'שמירת שינויים' }).click(); await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  const { data: st } = await sb.from('students').select('details').eq('id', ids[0]).single();
  ok('previous school saved from the official list', st?.details?.prevSchool === 'נחליאל (בנות)' && st?.details?.prevCity === 'מגדל העמק', JSON.stringify([st?.details?.prevSchool, st?.details?.prevCity]));
  await sb.from('students').delete().in('id', ids);
  console.log('ERRORS', errs.length ? errs : 'none'); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FATAL', e.message.slice(0, 600)); process.exit(1); });
