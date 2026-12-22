/** Official forms (Ministry of Education, bank): the original page as-is, with the student's details printed in place. */
import type { FormCtx, FormDef } from "../types";
import { at, atMark, esc } from "../h";

/** the parent who signs (father, otherwise mother) */
const signer = (c: FormCtx) => (c.father.name ? { ...c.father, last: c.s.last } : { ...c.mother, last: c.s.last });
const firstName = (full: string, last: string) => (last && full.endsWith(last) ? full.slice(0, -last.length).trim() : full);
const sz = 13;

/** the parent / student / address block shared by "כתב הסכמה" and "ויתור סודיות" */
const ministryHeader = (c: FormCtx) => {
  const p = signer(c);
  return [
    at(65.9, 21.2, firstName(p.name, c.s.last), { w: 17.2, center: true, size: sz }),
    at(38.8, 21.2, c.s.last, { w: 17.3, center: true, size: sz }),
    at(49.2, 24.4, p.id, { w: 17.3, center: true, size: sz }),
    at(22.7, 24.4, p.phone, { w: 17.3, center: true, size: sz }),
    at(57.4, 30.9, c.s.first, { w: 17.2, center: true, size: sz }),
    at(21.4, 30.9, c.s.last, { w: 17.3, center: true, size: sz }),
    at(40.3, 34.1, c.s.id, { w: 17.2, center: true, size: sz }),
    at(68.8, 40.6, c.s.city, { w: 17.3, center: true, size: sz }),
    at(46.6, 40.6, c.s.address, { w: 17.2, center: true, size: 12 }),
    at(40.3, 43.8, c.s.zip, { w: 11.1, center: true, size: sz }),
  ].join("");
};

export const ministryConsent: FormDef = {
  id: "ministryConsent",
  title: "כתב הסכמה (משרד החינוך)",
  group: "official",
  word: false,
  hint: "2 עמודים, הטופס הרשמי",
  pages: (c) => [
    { bg: "consent-1", html: ministryHeader(c) },
    { bg: "consent-2", html: "" },
  ],
};

export const ministryWaiver: FormDef = {
  id: "ministryWaiver",
  title: "ויתור סודיות (משרד החינוך)",
  group: "official",
  word: false,
  hint: "הטופס הרשמי",
  pages: (c) => [{ bg: "waiverMinistry-1", html: ministryHeader(c) }],
};

export const ministryHealth: FormDef = {
  id: "ministryHealth",
  title: "הצהרה על מצב בריאות (משרד החינוך)",
  group: "official",
  word: false,
  hint: "הטופס הרשמי",
  pages: (c) => {
    const p = signer(c);
    return [
      {
        bg: "health-1",
        html: [
          at(60, 24.2, c.s.last, { w: 21.5, center: true, size: sz }),
          at(20, 24.2, c.s.first, { w: 22.5, center: true, size: sz }),
          at(60, 27.4, c.s.id, { w: 24.5, center: true, size: sz }),
          c.s.gender === "זכר" ? `<div class="ov" style="left:43.4%;top:28.3%;width:3.7%;height:1.9%;border:1.6px solid #0b2a6b;border-radius:50%"></div>` : "",
          c.s.gender === "נקבה" ? `<div class="ov" style="left:38.1%;top:28.3%;width:4.9%;height:1.9%;border:1.6px solid #0b2a6b;border-radius:50%"></div>` : "",
          at(60, 30.6, c.s.birthCountry, { w: 23, center: true, size: sz }),
          at(20, 30.6, c.s.birth, { w: 20, center: true, size: sz }),
          at(60, 33.8, c.s.aliyah, { w: 21.5, center: true, size: sz }),
          at(12, 33.8, c.s.fullAddress, { w: 32, center: true, size: 12 }),
          at(62, 80.6, p.name, { w: 20.5, center: true, size: sz }),
          at(12, 80.6, c.today, { w: 18.5, center: true, size: sz }),
        ].join(""),
      },
    ];
  },
};

const EMP_ROW: Record<string, number> = { "עצמאי/ת": 80.5, עצמאי: 80.5, "שכיר/ה": 82.0, שכיר: 82.0, "לא עובד/ת": 83.6, "עקרת בית": 88.1, פנסיונר: 91.1, "פנסיונר/ית": 91.1 };
const FAMILY_MARK: Record<string, [number, number]> = { נשואים: [89.6, 68.9], גרושים: [89.6, 70.4], פרודים: [76.4, 70.4], "בתהליך גירושין": [76.4, 71.9] };

export const youthAliyah: FormDef = {
  id: "youthAliyah",
  title: "טופס עליית הנוער",
  group: "official",
  word: false,
  hint: "3 עמודים: בדיקת זכאות + דו״ח ראיון קליטה",
  pages: (c) => {
    const kids = c.s.siblings ? String(Number(c.s.siblings) + 1) : "";
    const idDigits = c.s.id.replace(/\D/g, "").padStart(c.s.id ? 9 : 0, "0").split("");
    const pid = (id: string, y: number) =>
      id
        .replace(/\D/g, "")
        .split("")
        .slice(-9)
        .map((dgt, i) => at(60.9 + i * 2.13, y, dgt, { size: 12, w: 2, center: true }))
        .join("");
    const fm = FAMILY_MARK[c.familyStatus];
    const empMark = (emp: string, x: number) => {
      const key = Object.keys(EMP_ROW).find((k) => emp.startsWith(k));
      return key ? atMark(x, EMP_ROW[key] + 0.7, true) : "";
    };
    return [
      {
        bg: "youthAliyah-1",
        html: [
          at(71.5, 8.0, c.s.full, { w: 20.5, center: true, size: sz }),
          at(56, 8.0, c.s.id, { w: 15, center: true, size: sz }),
          at(40, 8.0, c.s.birth, { w: 15.5, center: true, size: sz }),
          at(25, 8.0, c.s.birthCountry, { w: 15, center: true, size: sz }),
          at(10, 8.0, c.s.aliyah, { w: 15, center: true, size: sz }),
          at(74, 14.4, c.s.gradeLetter, { w: 19, center: true, size: sz }),
          at(55, 14.4, c.inst.name, { w: 19, center: true, size: sz }),
          at(10, 14.4, c.s.fullAddress, { w: 25.5, center: true, size: 12 }),
          at(30, 17.4, c.s.email, { w: 50, center: true, size: 12 }),
          c.familyStatus === "נשואים" ? atMark(93.3, 21.3, true) : "",
          c.familyStatus === "גרושים" ? atMark(93.3, 23.2, true) : "",
          /^חד הורי/.test(c.familyStatus) ? atMark(93.3, 25.2, true) : "",
          at(78.5, 30.4, kids, { w: 14.5, center: true, size: sz }),
          at(45.5, 44.9, c.mother.employment, { w: 36, center: true, size: sz }),
          at(9, 44.9, c.father.employment, { w: 36, center: true, size: sz }),
        ].join(""),
      },
      {
        bg: "youthAliyah-2",
        html: [
          at(83.2, 19.6, c.year, { w: 8.6, center: true, size: 12 }),
          at(71, 19.6, c.today, { w: 12, center: true, size: 12 }),
          ...idDigits.map((dgt, i) => at(72.3 + i * 2.18, 24.9, dgt, { size: 12, w: 2, center: true })),
          at(55, 24.9, c.s.last, { w: 17, center: true, size: sz }),
          at(43.5, 24.9, c.s.first, { w: 11.5, center: true, size: 12 }),
          c.s.gender === "זכר" ? atMark(40.9, 24.0, true) : "",
          c.s.gender === "נקבה" ? atMark(40.9, 25.6, true) : "",
          at(33.6, 24.9, c.s.birth.replace(/\.(\d{2})(\d{2})$/, ".$2"), { w: 9.4, center: true, size: 10 }),
          at(24.7, 24.9, c.s.birthCountry, { w: 8.8, center: true, size: 11 }),
          at(5, 24.9, c.s.aliyah, { w: 19, center: true, size: 11 }),
          at(69.5, 32.4, c.s.address, { w: 22, center: true, size: 12 }),
          at(53, 32.4, c.s.city, { w: 12, center: true, size: 12 }),
          at(48, 32.4, c.s.zip, { w: 5, center: true, size: 11 }),
          at(36, 32.4, "ישראל", { w: 12, center: true, size: 12 }),
          at(22, 32.4, c.s.homePhone, { w: 14, center: true, size: 12 }),
          at(4, 30.7, c.father.phone, { w: 16, center: true, size: 11 }),
          at(4, 32.4, c.mother.phone, { w: 16, center: true, size: 11 }),
          pid(c.father.id, 55.0),
          at(38.5, 55.0, c.s.last, { w: 21.5, center: true, size: 12 }),
          at(23.5, 55.0, firstName(c.father.name, c.s.last), { w: 14.5, center: true, size: 12 }),
          at(15, 55.0, c.father.birthYear, { w: 8.5, center: true, size: 12 }),
          pid(c.mother.id, 56.7),
          at(38.5, 56.7, c.s.last, { w: 21.5, center: true, size: 12 }),
          at(23.5, 56.7, firstName(c.mother.name, c.s.last), { w: 14.5, center: true, size: 12 }),
          at(15, 56.7, c.mother.birthYear, { w: 8.5, center: true, size: 12 }),
          at(54, 60.7, c.s.siblings, { w: 4, center: true, size: 12 }),
          fm ? atMark(fm[0], fm[1], true) : "",
          c.familyStatus === "נשואים" ? atMark(61.6, 68.9, true) : "",
          empMark(c.father.employment, 70.9),
          empMark(c.mother.employment, 73.4),
        ].join(""),
      },
      {
        bg: "youthAliyah-3",
        html: [at(55.5, 8.4, c.prev.school, { w: 20, center: true, size: 12 }), at(88, 13.6, c.prev.grade, { w: 9, center: true, size: 12 })].join(""),
      },
    ];
  },
};

export const directDebit: FormDef = {
  id: "directDebit",
  title: "הוראת קבע",
  group: "official",
  word: false,
  hint: "טופס הבנק של מגדל אור",
  pages: (c) => {
    const p = signer(c);
    return [
      {
        bg: "directDebit-1",
        html: [
          at(72.5, 36.5, c.s.last, { w: 19.5, center: true, size: sz }),
          at(54, 36.5, firstName(p.name, c.s.last), { w: 18.5, center: true, size: sz }),
          at(35, 36.5, c.father.name ? firstName(c.father.name, c.s.last) : "", { w: 19, center: true, size: sz }),
          at(15.5, 36.5, p.id, { w: 19.5, center: true, size: sz }),
          at(84, 40.0, c.s.city, { w: 8.5, center: true, size: 11 }),
          at(66.5, 40.0, c.s.address, { w: 17.5, center: true, size: 11 }),
          at(55.5, 40.0, c.s.zip, { w: 5, center: true, size: 10 }),
          at(31, 40.0, c.s.homePhone, { w: 14, center: true, size: 11 }),
          at(15.5, 40.0, p.phone, { w: 15.5, center: true, size: 11 }),
          at(76.5, 44.6, c.s.full, { w: 15.5, center: true, size: 12 }),
          at(46, 44.6, c.inst.name, { w: 15, center: true, size: 12 }),
          at(30.5, 44.6, c.s.gradeLetter, { w: 15.5, center: true, size: 12 }),
          at(15.5, 44.6, c.year, { w: 15, center: true, size: 12 }),
        ].join(""),
      },
    ];
  },
};

export const annualHealth: FormDef = {
  id: "annualHealth",
  title: "הצהרת בריאות שנתית (משרד החינוך)",
  group: "official",
  word: false,
  hint: "4 עמודים, הטופס הרשמי",
  pages: (c) => {
    const p = signer(c);
    return [
      {
        bg: "annualHealth-1",
        html: [
          // the scanned form says "לשנה"ל תשפ"ו": cover the old year and print the school year on screen
          c.year
            ? `<div class="ov" style="left:33%;top:26.6%;width:15.6%;height:4.1%;transform:none;background:#fff;display:flex;align-items:center;justify-content:center;padding-right:10px;box-sizing:border-box;font:italic 800 40px 'David Libre','Frank Ruhl Libre',David,serif;color:#5a5a5a">${esc(c.year)}</div>`
            : "",
          at(56, 59.1, c.s.full, { w: 15.5, center: true, size: sz }),
          at(44, 59.1, c.s.id, { w: 10, center: true, size: 12 }),
          at(34.5, 59.1, c.s.gradeLetter, { w: 6, center: true, size: sz }),
          at(15, 59.1, c.inst.name, { w: 14.5, center: true, size: sz }),
        ].join(""),
      },
      // questions 2-6 of part א' (chronic problems, medication, sensitivities, EpiPen)
      { bg: "annualHealth-1b", html: "" },
      { bg: "annualHealth-2", html: "" },
      {
        bg: "annualHealth-3",
        html: [
          at(55, 50.2, c.father.name, { w: 14.5, center: true, size: 12 }),
          at(29, 50.2, c.father.phone, { w: 16, center: true, size: 12 }),
          at(55, 51.8, c.mother.name, { w: 14.5, center: true, size: 12 }),
          at(29, 51.8, c.mother.phone, { w: 16, center: true, size: 12 }),
          at(50, 72.5, p.name, { w: 18, center: true, size: sz }),
          at(25, 72.5, p.id, { w: 17, center: true, size: sz }),
          at(50, 74.9, c.today, { w: 19, center: true, size: sz }),
        ].join(""),
      },
    ];
  },
};

export const OFFICIAL_FORMS = [annualHealth, ministryConsent, ministryHealth, ministryWaiver, youthAliyah, directDebit];
