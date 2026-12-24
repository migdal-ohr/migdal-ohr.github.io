/** Letters the office sends parents before the school year starts, as on the office's own files. */
import type { FormDef } from "../types";
import { esc, rich, textLines } from "../h";

export const dormLetter: FormDef = {
  id: "dormLetter",
  title: "מכתב ממנהל הפנימייה (יום הקליטה)",
  group: "letters",
  hint: "רשימה מומלצת ליום הקליטה, מהמשפחתונים",
  texts: [
    {
      key: "body",
      label: "פסקאות המכתב (שורה לכל פסקה)",
      rows: 8,
      default: `תקופת הקליטה בפנימייה הינה תקופה רגישה ומורכבת גם לכם, וגם לילדכם המשתלב בפנימייה. בכדי לתמוך בילד וללוות אותו בצורה המותאמת ביותר, חשוב כי תהיו קשובים למה שעובר עליכם ולמה שעובר על ילדכם.
אנו מצפים להכיר ולהעמיק עמכם את הקשר, ומקווים להיות עבורכם בכל מה שתצטרכו. הפנימיה עושה כל מאמץ לספק את הצרכים של הילד אך מכירה בכך שהקשר והחיבור אליכם הוא המשמעותי ביותר, על כן מזמינים אתכם ללוות את הילד במהלך היום הראשון בפנימייה ולארוז עבורו את הדברים שיחברו אותו אליכם ולבית.
מצרפים רשימה מומלצת ליום הקליטה:`,
    },
    {
      key: "items",
      label: "הרשימה המומלצת (שורה לכל פריט)",
      rows: 11,
      default: `פריט שהילד אוהב (תמונה, חפץ, משהו משמעותי לילד)
תפילין וטלית.
כלי היגיינה.
פיג'מות, נעלי ספורט/בית.
מכנס קצר לרחצה בבריכה.
דמי כיס.
ציוד שהילד בוחר לביה"ס.
טיפול תרופתי לחודש הראשון במידה ונוטל.
כרטיס קופ"ח.
פנקס חיסונים.
מעקבים רפואיים עדכניים.`,
    },
    {
      key: "sign",
      label: "חתימה (שורה לכל שורה)",
      rows: 3,
      default: `בברכה ובכבוד רב,
פנחס סלטון
מנהל המשפחתונים`,
    },
  ],
  pages: (c) => [
    {
      letterhead: "blue",
      html: `<div style="position:absolute;top:-38px;left:278px;width:98px;height:22px;background:#fff;text-align:center;font-size:15px;font-weight:800;color:#1f3a8a;line-height:22px">משפחתונים</div>
<div style="padding:16px 50px 0;font-size:15px;line-height:1.32">
<p style="text-align:left;margin:0 0 18px">שנה"ל ${esc(c.year)}</p>
<p style="margin:0 0 18px">הורים יקרים,</p>
${textLines(c.t("dormLetter", "body"))
  .map((l) => `<p style="margin:0 0 18px;text-align:justify">${rich(l)}</p>`)
  .join("")}
<ul style="margin:-10px 0 0;padding-right:40px;font-weight:700;line-height:1.3">${textLines(c.t("dormLetter", "items"))
        .map((l) => `<li style="margin-bottom:6px">${rich(l)}</li>`)
        .join("")}</ul>
<div style="width:180px;margin:28px auto 0 0;line-height:1.3">${textLines(c.t("dormLetter", "sign"))
        .map((l) => `<p style="margin:0">${rich(l)}</p>`)
        .join("")}</div>
</div>`,
    },
  ],
};

export const yearUpdates: FormDef = {
  id: "yearUpdates",
  title: "עדכונים לתחילת השנה",
  group: "letters",
  hint: "מועד הפתיחה, הסעות, פלאפונים, ציוד ותלבושת",
  texts: [
    { key: "title", label: "כותרת", rows: 1, default: `עדכונים לתחילת שנה"ל תשפ"ז הבעל"ט` },
    {
      key: "intro",
      label: "פתיחה (שורה לכל שורה; **מודגש**)",
      rows: 4,
      default: `ברצוננו לברך אתכם בברכת ברוכים הבאים בשערי מוסדות **מגדל אור** המפוארים,
אנו עושים הכל בכדי לקבל אתכם בצורה ראויה ובמוכנות הטובה ביותר.
לקראת פתיחת שנת הלימודים **תשפ"ז** במוסדותינו הרינו להודיעכם מספר דברים חשובים:`,
    },
    {
      key: "items",
      label: "הסעיפים (שורה שמתחילה במספר = סעיף, שורה שמתחילה ב- = פריט ברשימה; **מודגש**, __קו תחתון__)",
      rows: 24,
      default: `1. **תחילת השנה** - **__אי"ה ביום שני יח' אלול תשפ"ו 31.08.26__**
2. **שבת ראשונה** - התלמידים יצאו לבית.
3. **עליית הנוער** - הורים שטרם השלימו את שליחת המסמכים לצורך דרגה נא ליצור קשר במיידי עם משרדי הרישום.
4. **הסעות** - התלמידים יזכו להסעות הלוך לפנימייה ושוב לבית בכל שבת חופשה או חופשה מסודרת. בכל עניין ההסעות
ניתן לפנות לאחראי הסעות __ישראל דנן__ בטלפון: 052-7651265 או 073-2227127.
**(להסעות ביום הראשון של הלימודים בלבד ניתן ליצור קשר עם משרד הרישום בטלפון/ווצאפ- 073-2227020).**
5. **פלאפונים - ניתן להביא פלאפונים כשרים עם חתימה בלבד! , ללא טאצ' וכן לא מכשיר שיומי חצי טאצ'**
**ואין אפשרות להביא טלפון מוגן / מוכשר!**
**__פלאפון לא כשר יוחרם עד לסוף השנה__ וגם ההורים לא יוכלו לקבלו גם אם הוא של האח/ות או של הדוד/ה.**
6. **ציוד לפנימייה** - ביגוד לשבוע, מברשת + משחת שיניים, הלבשה אישית, פיג'מה, בגד ים, מגבת גוף ופנים,
כלי-רחצה, נעלי-בית, ביגוד לשבת, כרטיס קופת-חולים, מצעים שמיכות וכריות יינתנו ע"י המוסד.
**__כיפה שחורה בלבד, טלית קטן חובה!__**
7. **תלבושת** - יש לשלוח עם התלמיד ביום הראשון ללימודים 250 ₪ עבור 8 חולצות קיץ ו2 קפוצ'ונים לחורף.
8. **ציוד לימודי** - __כל ספרי הלימוד יינתנו ע"י המוסד!__
והנכם מתבקשים לרכוש ולהקפיד דווקא על הרשימה כדלקמן:
- קלסר שחור A4 עבה (למקצועות קודש: גמרא, נביא, הלכה, חומש, פרשת-שבוע).
- 100 שמרדפים A4.
- חבילת חוצצים A4.
- 5 דפדפות שורה A4.
- ילקוט, קלמר ובתוכו : 5 עפרונות, מחק, מחדד, מספריים, 4 עטי פיילוט 4.0 בצבעים: שחור, כחול, אדום וירוק.
- סרגל, דבק נוזלי, טיפקס ומחשבון.
- מחברות:2 מחברות שורה, שתי מחברות חשבון, שתי מחברות אנגלית`,
    },
    {
      key: "end",
      label: "סיום (שורה לכל שורה, באמצע הדף; **מודגש**)",
      rows: 5,
      default: `**יש להקפיד על קלסר, ילקוט וכו' ללא דמויות, שחקנים וכדו'.**
הציוד נשמר בארון הכיתה, יש להקפיד לרשום על הציוד את שם התלמיד.
**בברכת הצלחה**
**צוות הרישום**`,
    },
  ],
  pages: (c) => {
    const items = textLines(c.t("yearUpdates", "items"))
      .map((l) => {
        const num = /^(\d+)\.\s*(.*)$/.exec(l);
        if (num) return `<p style="margin:13px 0 0;font-size:15px"><b style="font-size:16px">${num[1]}.</b> ${rich(num[2])}</p>`;
        if (l.startsWith("-")) return `<p style="margin:2px 34px 0 0;font-size:13.5px">${rich(l)}</p>`;
        return `<p style="margin:2px 20px 0 0;font-size:14px">${rich(l)}</p>`;
      })
      .join("");
    const end = textLines(c.t("yearUpdates", "end"));
    return [
      {
        letterhead: "green",
        html: `<div style="font-family:'Assistant','Heebo',Arial,sans-serif;line-height:1.3">
<p style="text-align:center;font-size:19px;font-weight:800;margin:2px 0 14px"><u style="text-underline-offset:4px">${rich(c.t("yearUpdates", "title"))}</u></p>
${textLines(c.t("yearUpdates", "intro"))
  .map((l, i, a) => `<p style="text-align:center;font-size:15.5px;margin:0 0 ${i === a.length - 2 ? 12 : 2}px">${rich(l)}</p>`)
  .join("")}
${items}
<div style="text-align:center;margin-top:14px">${end
          .map((l, i) => `<p style="text-align:center;margin:0 0 ${i === end.length - 3 ? 12 : 2}px;font-size:${i < end.length - 2 ? 13 : 14.5}px">${rich(l)}</p>`)
          .join("")}</div>
</div>`,
      },
    ];
  },
};

export const START_OF_YEAR_FORMS = [dormLetter, yearUpdates];
