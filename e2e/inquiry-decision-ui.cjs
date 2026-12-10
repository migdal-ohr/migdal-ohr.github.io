// v3.13: quick "new inquiry" intake (phone call → מתעניינים) + admission decision with reason in the card and the student file.
// Uses a made-up student (last name "ברק-טסט") and cleans up everything it creates.
// Needs: preview on :4173, user e2e-admin@test.local, E2E_PW.
const { chromium } = require('playwright'); const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const S = path.join(__dirname, 'shots'); const BASE = 'http://127.0.0.1:4173';
const sb = createClient(process.env.VITE_SUPABASE_URL || 'https://uibnnfcneqlpghinljpz.supabase.co', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_0lAO8fG6IwtB4I1Ojq3LHQ_2sSD8cHX', { auth: { persistSession: false } });
const LAST = 'ברק-טסט'; const PHONE = '0509998877';
(async () => {
  let ok = true; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) ok = false; };
  const { error: le } = await sb.auth.signInWithPassword({ email: 'e2e-admin@test.local', password: process.env.E2E_PW }); if (le) throw le;
  const cleanup = async () => {
    const { data: st } = await sb.from('students').select('id').eq('last_name', LAST);
    const ids = (st ?? []).map((s) => s.id);
    if (ids.length) {
      await sb.from('student_log').delete().in('student_id', ids);
      await sb.from('students').delete().in('id', ids);
    }
  };
  await cleanup();

  // ---- parents filled the registration form → counted as מתעניינים
  const anon = createClient(process.env.VITE_SUPABASE_URL || 'https://uibnnfcneqlpghinljpz.supabase.co', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_0lAO8fG6IwtB4I1Ojq3LHQ_2sSD8cHX', { auth: { persistSession: false } });
  const { data: reg, error: re } = await anon.rpc('public_register', { p: { firstName: 'רפאל', lastName: LAST, grade: 7, fatherName: 'משה', fatherPhone: '0501234999', registrationTrack: 'metivta', city: 'עפולה' } });
  if (re) throw re;
  const { data: web } = await sb.from('students').select('id, stage, source, details').eq('last_name', LAST).eq('first_name', 'רפאל').single();
  check(reg === 'ok' && web?.stage === 'leads' && web?.source === 'web_form' && web?.details?.inquirySource === 'web_form', 'form registration saved as "מתעניינים" (web form)');
  const { data: webLog } = await sb.from('activity_logs').select('description').eq('student_id', web.id);
  check((webLog ?? []).some((l) => l.description.startsWith('מתעניין חדש מילא טופס הרשמה')), 'notification says "מתעניין חדש מילא טופס"');

  const b = await chromium.launch();
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1300, height: 950 }, locale: 'he-IL' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto(BASE + '/auth'); await p.getByLabel('אימייל').fill('e2e-admin@test.local'); await p.getByLabel('סיסמה').fill(process.env.E2E_PW);
    await p.getByRole('button', { name: 'כניסה' }).click(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });

    // ---- closed students leave the "asked for a new date" banner; likely duplicates are flagged in the card
    const { error: fe } = await sb.rpc('insert_students', { p_rows: [
      { firstName: 'אבי', lastName: LAST, grade: 8, stage: 'meeting', rsvpStatus: 'reschedule_requested', fatherPhone: '0507770001', details: { outcome: 'rejected', outcomeReason: 'רמה לימודית' } },
      { firstName: 'אבי', lastName: LAST, grade: 8, stage: 'leads', fatherPhone: '0507770001' },
    ] });
    if (fe) throw fe;
    await p.reload(); await p.getByRole('heading', { name: 'המשימות להיום' }).waitFor({ timeout: 30000 });
    const { data: cur } = await sb.from('school_years').select('id').eq('is_current', true).single();
    const { data: open } = await sb.from('students').select('id, details').eq('school_year_id', cur.id).eq('rsvp_status', 'reschedule_requested').eq('is_archived', false);
    const expected = (open ?? []).filter((r) => !['rejected', 'not_suitable', 'left'].includes(r.details?.outcome)).length;
    const banner = p.locator('[data-testid=reschedule-banner]');
    const shown = (await banner.count()) ? Number((await banner.innerText()).match(/\d+/)?.[0] ?? 0) : 0;
    check(shown === expected, `banner counts only open requests (${shown}, expected ${expected}; the turned-down test student is left out)`);
    if (expected === 1) {
      await banner.click();
      check(await p.getByRole('dialog').count() === 1, 'clicking the banner with one family opens its card');
      await p.keyboard.press('Escape');
    }

    // ---- list: "how they came" filter + "מילא טופס" badge
    await p.getByRole('button', { name: 'רשימת תלמידים' }).first().click();
    await p.getByRole('button', { name: 'רשימה' }).click();
    await p.getByRole('button', { name: /סינון/ }).click();
    await p.getByRole('combobox', { name: 'איך הגיע' }).click(); await p.getByRole('option', { name: 'מילאו טופס הרשמה' }).click();
    await p.getByLabel('חיפוש', { exact: true }).fill(LAST); await p.waitForTimeout(800);
    const formRows = p.locator('tbody tr');
    check((await formRows.count()) === 1 && (await formRows.first().locator('[data-testid=form-badge]').count()) === 1, 'filter "מילאו טופס" shows the form registrant with the badge');
    await p.getByRole('button', { name: /נקה/ }).first().click().catch(() => {});
    await p.getByLabel('חיפוש', { exact: true }).fill('');
    await p.getByRole('combobox', { name: 'איך הגיע' }).click(); await p.getByRole('option', { name: 'איך הגיע: הכל' }).click();
    await p.getByLabel('חיפוש', { exact: true }).fill(LAST); await p.waitForTimeout(800);
    await p.locator('tbody tr', { hasText: 'אבי' }).first().locator('td:nth-child(2)').click();
    const dcard = p.getByRole('dialog'); await dcard.waitFor();
    check(await dcard.locator('[data-testid=card-duplicate]').count() === 1, 'card warns about a likely duplicate card');
    await dcard.screenshot({ path: S + '/card-duplicate.png' });
    await p.keyboard.press('Escape');
    await p.getByLabel('חיפוש', { exact: true }).fill('');

    // ---- inquiry card from the side menu (the fields of the usual WhatsApp message)
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    await p.locator('[data-testid=sidebar-new-inquiry]').click();
    const dlg = p.locator('[data-testid=quick-inquiry]'); await dlg.waitFor();
    await dlg.getByRole('combobox', { name: 'מוסד' }).click(); await p.getByRole('option', { name: /מתיבתא/ }).first().click();
    check(/תשפ"ז/.test(await dlg.getByRole('combobox', { name: 'לשנת' }).innerText()), 'year defaults to the year on screen');
    await dlg.getByLabel('שם', { exact: true }).fill('יוסי'); await dlg.getByLabel('משפחה', { exact: true }).fill(LAST);
    await dlg.getByRole('combobox', { name: 'כיתה' }).click(); await p.getByRole('option', { name: 'כיתה ז׳' }).click();
    await dlg.getByRole('combobox', { name: 'בן / בת' }).click(); await p.getByRole('option', { name: 'בן' }).click();
    await dlg.getByLabel('עיר', { exact: true }).fill('עפולה');
    await dlg.getByLabel('שם האמא').fill('שרה'); await dlg.getByLabel('טלפון אמא').fill('0521110000');
    await dlg.getByLabel('שם האבא').fill('דוד'); await dlg.getByLabel('טלפון אבא').fill(PHONE);
    await dlg.getByLabel('הערות', { exact: true }).fill('שאל על הסעות מעפולה ועל יום פתוח');
    await dlg.getByLabel('טיפול תרופתי').fill('ריטלין'); await dlg.getByLabel('אלרגיות').fill('בוטנים');
    await dlg.getByRole('combobox', { name: 'ועדת השמה' }).click(); await p.getByRole('option', { name: 'בתהליך' }).click();
    await dlg.getByLabel('אבחונים').fill('הפרעת קשב');
    await dlg.getByRole('combobox', { name: 'מוכרים ברווחה' }).click(); await p.getByRole('option', { name: 'לא', exact: true }).click();
    await dlg.getByRole('combobox', { name: 'דרך הגעה' }).click(); await p.getByRole('option', { name: 'דרך פעיל' }).click();
    const askRec = await dlg.getByRole('combobox', { name: 'איזה פעיל' }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    if (!askRec) await dlg.screenshot({ path: S + '/inquiry-recruiter-fail.png' });
    check(askRec, '"דרך פעיל" asks which recruiter (' + (await dlg.getByRole('combobox', { name: 'דרך הגעה' }).innerText()) + ')');
    await dlg.getByRole('combobox', { name: 'דרך הגעה' }).click(); await p.getByRole('option', { name: 'חבר / המלצה' }).click();
    await dlg.getByLabel('לחזור אליהם בתאריך').fill('2026-12-20');
    await dlg.getByRole('button', { name: 'העתקה לוואטסאפ' }).click(); await p.waitForTimeout(300);
    const msg = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    check(/^\*מתיבתא.*תשפ"ז\*/.test(msg) && /\*אלרגיות:\* בוטנים/.test(msg) && /\*ועדת השמה:\* בתהליך/.test(msg) && /\*דרך הגעה:\* חבר \/ המלצה/.test(msg), 'copy as the usual WhatsApp message');
    await dlg.screenshot({ path: S + '/quick-inquiry.png' });
    await p.locator('[data-testid=quick-inquiry-save]').click();
    await dlg.waitFor({ state: 'hidden', timeout: 15000 });
    await p.waitForTimeout(1500);

    const { data: st } = await sb.from('students').select('id, stage, source, father_name, father_phone, mother_name, mother_phone, grade, city, track, notes, details, school_year_id').eq('last_name', LAST).eq('first_name', 'יוסי').single();
    check(st && st.stage === 'leads' && st.source === 'inquiry' && st.school_year_id === cur.id, `saved as "מתעניינים" this year (stage=${st?.stage}, source=${st?.source})`);
    check(st?.father_name === 'דוד' && st?.father_phone === PHONE && st?.mother_name === 'שרה' && st?.mother_phone === '0521110000' && st?.grade === 7 && st?.city === 'עפולה' && st?.track === 'metivta', 'both parents, phones, grade, city, institution saved');
    const d0 = st?.details ?? {};
    check(d0.medication === 'ריטלין' && d0.allergies === 'בוטנים' && d0.placementCommittee === 'pending' && d0.diagnoses === 'הפרעת קשב' && d0.welfareKnown === 'no' && d0.commute === undefined, 'health and welfare saved');
    check(d0.inquirySource === 'recommendation' && d0.gender === 'm' && /הסעות/.test(st?.notes ?? ''), '"דרך הגעה" (friend), gender, notes saved');
    const { data: log } = await sb.from('student_log').select('kind, summary, followup_on, participant').eq('student_id', st.id);
    check(log?.length === 1 && log[0].kind === 'call' && log[0].followup_on === '2026-12-20' && /הסעות/.test(log[0].summary), 'the call is in the student log with a follow-up date');

    // ---- inquiry for next year
    await p.locator('[data-testid=sidebar-new-inquiry]').click(); await dlg.waitFor();
    await dlg.getByRole('combobox', { name: 'לשנת' }).click(); await p.getByRole('option', { name: /שנה הבאה/ }).click();
    await dlg.getByLabel('שם', { exact: true }).fill('משה'); await dlg.getByLabel('משפחה', { exact: true }).fill(LAST);
    await dlg.getByLabel('טלפון אמא').fill('0507776655');
    await p.locator('[data-testid=quick-inquiry-save]').click(); await dlg.waitFor({ state: 'hidden', timeout: 15000 }); await p.waitForTimeout(1000);
    const { data: nx } = await sb.from('students').select('school_year_id, stage, mother_phone, school_years(name)').eq('last_name', LAST).eq('first_name', 'משה').single();
    check(nx?.school_years?.name === 'תשפ"ח' && nx?.stage === 'leads' && nx?.mother_phone === '0507776655', 'next-year inquiry saved in תשפ"ח');

    // ---- duplicate warning while typing
    await p.locator('[data-testid=sidebar-new-inquiry]').click(); await dlg.waitFor();
    await dlg.getByLabel('טלפון אבא').fill('050-999-8877');
    check(await dlg.locator('[data-testid=quick-inquiry-dupe]').getByText(`יוסי ${LAST}`).count() === 1, 'warns that the caller is already in the system');
    await dlg.getByRole('button', { name: 'פתיחה' }).click();

    // ---- decision in the card
    const card = p.getByRole('dialog'); await card.getByText(`יוסי ${LAST}`).first().waitFor({ timeout: 15000 });
    const box = card.locator('[data-testid=decision-box]'); await box.waitFor();
    check(/עוד לא התקבלה החלטה/.test(await box.innerText()), 'decision box shows "no decision yet"');
    await box.locator('[data-testid=decision-edit]').click();
    await box.getByRole('combobox', { name: 'החלטה' }).click(); await p.getByRole('option', { name: 'לא התקבל' }).click();
    await box.getByRole('button', { name: 'רמה לימודית' }).click(); await box.getByRole('button', { name: 'אין מקום בכיתה' }).click();
    await box.getByLabel('פירוט ההחלטה').fill('נבחן אצל הרב, לא עמד ברף בגמרא. הוצע לנסות שוב בשנה הבאה.');
    await box.screenshot({ path: S + '/decision-edit.png' });
    await box.locator('[data-testid=decision-save]').click();
    await box.locator('[data-testid=decision-view]').waitFor({ timeout: 10000 });
    const view = await box.innerText();
    check(/לא התקבל/.test(view) && /רמה לימודית · אין מקום בכיתה/.test(view) && /E2E Admin/.test(view), 'decision, reasons, who decided shown in the card');
    await box.screenshot({ path: S + '/decision-view.png' });
    const top = card.locator('[data-testid=card-outcome-banner]');
    check(/לא התקבל/.test(await top.innerText()) && /רמה לימודית/.test(await top.innerText()), 'decision shown at the top of the card');
    check(/בוטנים/.test(await card.locator('[data-testid=card-background]').innerText()), 'health / welfare box in the card');
    await card.screenshot({ path: S + '/card-top.png' });
    const { data: st2 } = await sb.from('students').select('details').eq('id', st.id).single();
    const d = st2.details;
    check(d.outcome === 'rejected' && d.outcomeReason === 'רמה לימודית · אין מקום בכיתה' && /לא עמד ברף/.test(d.outcomeNote) && d.outcomeBy === 'E2E Admin' && !!d.outcomeAt, 'decision saved with reason, note, date and who');

    // ---- the student file shows it too
    await card.getByRole('button', { name: 'תיק תלמיד' }).click();
    const fileBox = p.locator('[data-testid=decision-box]').first(); await fileBox.waitFor({ timeout: 15000 });
    check(/לא התקבל/.test(await fileBox.innerText()) && /לא עמד ברף/.test(await fileBox.innerText()), 'decision shown in the student file');

    // ---- change to accepted from the file; reason chips change with the decision
    await fileBox.locator('[data-testid=decision-edit]').click();
    await fileBox.getByRole('combobox', { name: 'החלטה' }).click(); await p.getByRole('option', { name: 'התקבל', exact: true }).click();
    const accChip = await fileBox.getByRole('button', { name: 'עבר ראיון ומבחן' }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(accChip && (await fileBox.getByRole('button', { name: 'רמה לימודית' }).count()) === 0, 'reasons for "accepted" offered (rejection reasons gone)');
    await fileBox.getByRole('button', { name: 'עבר ראיון ומבחן' }).click();
    await fileBox.getByLabel('תאריך הגעה למוסד').fill('2026-09-01');
    await fileBox.locator('[data-testid=decision-save]').click(); await p.waitForTimeout(1500);
    const dates = await fileBox.locator('[data-testid=decision-dates]').innerText();
    check(/הגעה למוסד\s*1\.9\.2026/.test(dates) && /נכנס למערכת/.test(dates) && /עזיבה\s*—/.test(dates), 'arrival date shown next to the system-entry date: ' + dates.replace(/\s+/g, ' '));
    const { data: st3 } = await sb.from('students').select('details').eq('id', st.id).single();
    check(st3.details.outcome === 'accepted' && st3.details.outcomeReason === 'עבר ראיון ומבחן' && st3.details.startDate === '2026-09-01', 'decision + arrival date updated from the file');
    await p.screenshot({ path: S + '/decision-file.png' });

    // ---- left: leaving date filled with today automatically
    await fileBox.locator('[data-testid=decision-edit]').click();
    await fileBox.getByRole('combobox', { name: 'החלטה' }).click(); await p.getByRole('option', { name: 'עזב' }).click();
    const endVal = await fileBox.getByLabel('תאריך עזיבה').inputValue();
    check(/^\d{4}-\d{2}-\d{2}$/.test(endVal), 'choosing "עזב" fills the leaving date (' + endVal + ')');
    await fileBox.getByRole('button', { name: 'עבר למוסד אחר' }).click();
    await fileBox.locator('[data-testid=decision-save]').click(); await p.waitForTimeout(1500);
    await fileBox.screenshot({ path: S + '/decision-dates.png' });
    const { data: st4 } = await sb.from('students').select('details').eq('id', st.id).single();
    check(st4.details.outcome === 'left' && st4.details.endDate === endVal && st4.details.startDate === '2026-09-01', 'left: leaving date saved, arrival date kept');

    // ---- duplicates screen: merge one pair, mark another as "not duplicates"
    await p.keyboard.press('Escape').catch(() => {});
    const { error: fe2 } = await sb.rpc('insert_students', { p_rows: [
      { firstName: 'דני', lastName: LAST, grade: 9, stage: 'leads', motherPhone: '0507770002' },
      { firstName: 'דני', lastName: LAST, grade: 9, stage: 'leads', motherPhone: '0507770002' },
    ] });
    if (fe2) throw fe2;
    await p.goto(BASE + '/#duplicates'); await p.locator('[data-testid=duplicates-view]').waitFor({ timeout: 30000 });
    check(await p.getByRole('button', { name: /כרטיסים כפולים/ }).count() >= 1, 'side menu has "כרטיסים כפולים"');
    const avi = p.locator('[data-testid=dup-group]', { hasText: `אבי ${LAST}` });
    await avi.waitFor({ timeout: 20000 });
    await avi.scrollIntoViewIfNeeded(); await avi.screenshot({ path: S + '/duplicates-group.png' });
    const { data: avis } = await sb.from('students').select('id').eq('last_name', LAST).eq('first_name', 'אבי');
    p.once('dialog', (dd) => dd.accept());
    await avi.locator('[data-testid=dup-merge]').click();
    await avi.waitFor({ state: 'detached', timeout: 20000 });
    const { data: avis2 } = await sb.from('students').select('id, is_archived, details, father_phone').in('id', avis.map((a) => a.id));
    const kept = avis2.filter((a) => !a.is_archived); const dropped = avis2.filter((a) => a.is_archived);
    check(kept.length === 1 && dropped.length === 1 && dropped[0].details?.mergedInto === kept[0].id && kept[0].father_phone === '0507770001', 'merge keeps one card and archives the duplicate (linked to the kept card)');
    const dani = p.locator('[data-testid=dup-group]', { hasText: `דני ${LAST}` });
    await dani.locator('[data-testid=dup-dismiss]').click();
    await dani.waitFor({ state: 'detached', timeout: 20000 });
    const { data: danis } = await sb.from('students').select('id').eq('last_name', LAST).eq('first_name', 'דני');
    const { data: dis } = await sb.from('duplicate_dismissals').select('a').in('a', danis.map((x) => x.id));
    check(dis?.length === 1, '"לא כפולים" is remembered');
    await p.screenshot({ path: S + '/duplicates-view.png' });

    check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) {
    console.log('FAIL exception', e.message); ok = false;
    await p.screenshot({ path: S + '/inquiry-fail.png' }).catch(() => {});
  } finally {
    await b.close();
    await cleanup();
    // activity lines written about the test student
    const { data: acts } = await sb.from('activity_logs').select('id').like('description', `%${LAST}%`);
    if (acts?.length) await sb.from('activity_logs').delete().in('id', acts.map((a) => a.id));
  }
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1);
})();
