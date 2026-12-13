import type { FormDef } from "../types";
import { PLACEMENT_LABELS, WELFARE_LABELS } from "@/types/crm";
import { asset } from "../engine";
import { cb, esc, grid, lines, sec } from "../h";

const logo = () => `<img src="${asset("logo.png")}" alt="" style="height:78px">`;

export const registration: FormDef = {
  id: "registration",
  title: "טופס רישום",
  group: "registration",
  hint: "כולל תמונה, פרטים מלאים וסימון המסמכים שהתקבלו",
  pages: (c) => {
    const photo = `<div class="photo">${c.photo ? `<img src="${c.photo}" alt="">` : "תמונה"}</div>`;
    const docs = [...c.docs.map((d) => ({ label: d.label, on: d.received })), ...c.stations.map((s) => ({ label: s.label, on: s.done }))];
    const half = Math.ceil(docs.length / 2);
    const docsTable = `<table class="plain ckgrid small">${Array.from({ length: half }, (_, i) => {
      const a = docs[i],
        b = docs[i + half];
      return `<tr><td>${cb(a.on)} ${esc(a.label)}</td><td>${b ? `${cb(b.on)} ${esc(b.label)}` : ""}</td></tr>`;
    }).join("")}</table>`;
    return [
      {
        letterhead: "none",
        html: `<table class="plain"><tr>
<td style="width:110px">${logo()}</td>
<td style="text-align:center;vertical-align:middle"><div style="font-size:13px">משרד הרישום</div><div style="font-size:24px;font-weight:800">טופס רישום ${esc(c.year)}</div><div style="font-size:13px">בנשיאות: הרב יצחק דוד גרוסמן שליט"א</div><div style="font-size:13px;margin-top:2px">מוסד: <b>${esc(c.inst.name || "________")}</b> · ${esc(c.s.grade)}</div></td>
<td style="width:112px;text-align:left">${photo}</td></tr></table>
${sec("א. פרטי התלמיד/ה")}
${grid([
  [
    { l: "מס' תעודת זהות", v: c.s.id },
    { l: "שם משפחה", v: c.s.last },
    { l: "שם פרטי", v: c.s.first },
    { l: "מין", v: c.s.gender },
    { l: "תאריך לידה", v: [c.s.birth, c.s.birthHeb].filter(Boolean).join(" · ") },
    { l: "אחים", v: c.s.siblings },
  ],
  [
    { l: "כתובת (רחוב, מספר בניין, מספר דירה)", v: c.s.address, span: 2 },
    { l: "עיר", v: c.s.city },
    { l: "טלפון בבית", v: c.s.homePhone },
    { l: "נייד התלמיד", v: c.s.mobile },
    { l: "קופת חולים", v: c.s.hmo },
  ],
  [
    { l: "ארץ לידה", v: c.s.birthCountry },
    { l: "תאריך עלייה", v: c.s.aliyah },
    { l: "אימייל", v: c.s.email, span: 2 },
    { l: "שיוך דתי", v: c.s.religious },
    { l: "מחוז עליית הנוער", v: "" },
  ],
])}
${sec("ב. פרטי ההורים")}
${grid([
  [
    { l: "ת.ז. האב", v: c.father.id },
    { l: "שם האב", v: c.father.name },
    { l: "שנות לימוד", v: c.father.schoolYears },
    { l: "טלפון נייד", v: c.father.phone },
    { l: "תעסוקה", v: [c.father.employment, c.father.avrech ? "אברך" : ""].filter(Boolean).join(", ") },
  ],
  [
    { l: "ת.ז. האם", v: c.mother.id },
    { l: "שם האם", v: c.mother.name },
    { l: "שנות לימוד", v: c.mother.schoolYears },
    { l: "טלפון נייד", v: c.mother.phone },
    { l: "תעסוקה", v: c.mother.employment },
  ],
  [
    { l: "מצב משפחתי", v: c.familyStatus, span: 2 },
    { l: "כתובת ההורים (אם שונה)", v: [c.father.address, c.father.city].filter(Boolean).join(", "), span: 3 },
  ],
])}
<table class="plain" style="margin-top:4px"><tr><td style="width:52%">${sec("ג. טפסים ותחנות")}${docsTable}</td><td>${sec("ד. התלמיד/ה למד/ה")}${grid([
          [
            { l: "בעיר", v: c.prev.city },
            { l: "בכיתה", v: c.prev.grade },
          ],
          [
            { l: 'בבי"ס', v: c.prev.school },
            { l: "עולה ל", v: c.s.gradeLetter },
          ],
        ])}${sec("ז. מועדים")}${grid([
          [
            { l: "תאריך סיור", v: c.tourDate },
            { l: "תאריך מבחן", v: "" },
          ],
        ])}</td></tr></table>
${sec("ה. הערות")}<div class="val" style="min-height:44px;font-size:13px;white-space:pre-wrap">${esc(c.notes.slice(0, 500))}</div>
${sec("ו. אבחונים / ועדת השמה / טיפול תרופתי")}
${grid([
  [
    { l: "אבחונים", v: c.f.diagnoses ?? "", span: 2 },
    { l: "ועדת השמה", v: c.f.placementCommittee ? PLACEMENT_LABELS[c.f.placementCommittee] ?? c.f.placementCommittee : "" },
    { l: "אפיון ועדת השמה", v: c.f.placementDetail ?? "" },
  ],
  [
    { l: "טיפול תרופתי קבוע", v: c.f.medication ?? "", span: 2 },
    { l: "אלרגיות", v: c.f.allergies ?? "", span: 2 },
  ],
])}
${sec("רווחה")}
${grid([
  [
    { l: "מוכרים ברווחה", v: c.f.welfareKnown ? WELFARE_LABELS[c.f.welfareKnown] ?? c.f.welfareKnown : "" },
    { l: "עו״ס מטפל/ת / פרטים", v: c.f.welfareNote ?? "", span: 3 },
  ],
])}
${sec("ח. החלטה ותאריכים")}
${grid([
  [
    { l: "החלטה", raw: `${cb(c.accepted === true)} התקבל &nbsp;&nbsp; ${cb(c.accepted === false)} לא התקבל${c.outcome && c.accepted === null ? ` &nbsp; (${esc(c.outcome)})` : ""}` },
    { l: "תאריך כניסה", v: c.startDate },
    { l: "תאריך יציאה", v: c.endDate },
    { l: "סיבת עזיבה", v: "" },
  ],
  [
    { l: "נרשם ע״י", v: c.registrar },
    { l: "פעיל מגייס", v: c.recruiter },
    { l: "תאריך הדפסה", v: c.today, span: 2 },
  ],
])}
<p class="center small muted" style="margin-top:10px">טלפון: 073-2227020 · פקס: 073-2227021 · ת.ד 995 · קמפוס בנים: הרב בוסקילה 10 · קמפוס בנות: אלי כהן 1, מגדל העמק<br><b>"החינוך של מחר מתחיל אתמול"</b></p>`,
      },
    ];
  },
};

export const berliner: FormDef = {
  id: "berliner",
  title: "טופס ברלינר",
  group: "registration",
  hint: "טופס רישום תלמידים (לרוחב)",
  pages: (c) => [
    {
      letterhead: "none",
      landscape: true,
      html: `<p style="text-align:left;margin:0">בס"ד</p>
<table class="g"><tr>
<td style="width:30%;vertical-align:middle;border-left:0"><table class="plain"><tr><td style="width:70px">${`<img src="${asset("logo.png")}" alt="" style="height:62px">`}</td><td style="vertical-align:middle">מגדל אור<br>להפצת תורה<br>וחינוך בצפון</td></tr></table></td>
<td style="text-align:center;vertical-align:middle;border-left:0;border-right:0"><b style="font-size:16px">בנשיאות:</b><br><b>הרב יצחק דוד גרוסמן שליט"א</b></td>
<td style="width:30%;text-align:left;vertical-align:middle;border-right:0">ת.ד 173 מגדל העמק 23100<br>טל': 073-2227238, פקס: 073-2227223</td></tr></table>
<h1 style="margin:8px 0">טופס רישום תלמידים/ות ${esc(c.year)}</h1>
${sec("א. פרטי התלמיד/ה")}
${grid([
  [
    { l: "מס' תעודת זהות", v: c.s.id },
    { l: "שם משפחה", v: c.s.last },
    { l: "שם פרטי", v: c.s.first },
    { l: "מין", v: c.s.gender },
    { l: "תאריך לידה", v: c.s.birth },
    { l: "ארץ לידה", v: c.s.birthCountry },
    { l: "ת. עלייה", v: c.s.aliyah },
    { l: "אחים", v: c.s.siblings },
  ],
  [
    { l: "כתובת", v: c.s.address, span: 2 },
    { l: "שכונה", v: "" },
    { l: "עיר", v: c.s.city },
    { l: "טלפון בבית", v: c.s.homePhone, span: 2 },
    { l: "קופת חולים", v: c.s.hmo },
  ],
])}
${sec("ב. פרטי ההורים")}
${grid([
  [
    { l: "מס' ת.ז. האב", v: c.father.id },
    { l: "שם האב", v: c.father.name },
    { l: "ש. לימוד", v: c.father.schoolYears },
    { l: "טלפון נייד", v: c.father.phone },
    { l: "מ. משפחתי", v: c.familyStatus },
    { l: "תעסוקה", v: c.father.employment },
  ],
  [
    { l: "מס' ת.ז. האם", v: c.mother.id },
    { l: "שם האם", v: c.mother.name },
    { l: "ש. לימוד", v: c.mother.schoolYears },
    { l: "טלפון נייד", v: c.mother.phone },
    { l: "מ. משפחתי", v: c.familyStatus },
    { l: "תעסוקה", v: c.mother.employment },
  ],
])}
<table class="plain" style="margin-top:6px"><tr><td style="width:34%">${sec("ה. התלמיד למד")}${grid([
        [{ l: 'בביה"ס', v: c.prev.school }],
        [{ l: "בכיתה", v: c.prev.grade }],
        [{ l: "בעיר", v: c.prev.city }],
        [{ l: "היה מאושר ב", raw: `${cb()} רווחה &nbsp; ${cb()} עליית הנוער &nbsp; ${cb()} לא מאושר` }],
      ])}</td><td>${sec("ו. הרשם והרישום")}${grid([
        [
          { l: "שם הרשם", v: c.registrar },
          { l: "ת. רישום", v: c.today },
          { l: "ת. כניסה", v: c.startDate },
          { l: "מיועד ללמוד ב- שם המוסד", v: c.inst.name },
          { l: "כיתה", v: c.s.gradeLetter },
        ],
        [{ l: "הערות", v: c.notes.slice(0, 220), span: 5 }],
      ])}<div class="small" style="border:1px solid #555;padding:4px 8px;margin-top:6px"><b>על תלמידי הפנימייה לצרף מסמכים:</b> 1. צילום ת.ז. של ההורים + ספח ילדים. 2. מכתב מרופא על מצב בריאותו של התלמיד/ה. 3. צילום 3 תלושי משכורת אחרונים של שני ההורים / אישור ביטוח לאומי / שומת מס.</div></td></tr></table>
<p class="small muted" style="margin-top:4px">הודפס ${esc(c.today)}</p>`,
    },
  ],
};

export const REGISTRATION_FORMS = [registration, berliner];
