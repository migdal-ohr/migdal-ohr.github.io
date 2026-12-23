import type { FormDef, FormGroup } from "./types";
import { REGISTRATION_FORMS } from "./templates/registration";
import { LETTER_FORMS } from "./templates/letters";
import { INTERVIEW_FORMS } from "./templates/interviews";
import { OFFICIAL_FORMS } from "./templates/official";
import { START_OF_YEAR_FORMS } from "./templates/startOfYear";

export const FORMS: FormDef[] = [...REGISTRATION_FORMS, ...LETTER_FORMS, ...START_OF_YEAR_FORMS, ...INTERVIEW_FORMS, ...OFFICIAL_FORMS];
export const FORM_BY_ID: Record<string, FormDef> = Object.fromEntries(FORMS.map((f) => [f.id, f]));
export const GROUP_ORDER: FormGroup[] = ["registration", "letters", "consent", "health", "social", "official"];

/** default texts of all forms: { formId: { key: text } } */
export const DEFAULT_TEXTS: Record<string, Record<string, string>> = Object.fromEntries(
  FORMS.filter((f) => f.texts?.length).map((f) => [f.id, Object.fromEntries(f.texts!.map((t) => [t.key, t.default]))]),
);

/** ready-made sets, in print order (as printed by the registration office) */
export const KITS: { id: string; title: string; hint: string; forms: string[] }[] = [
  { id: "duplex", title: "ערכה דו־צדדית", hint: "הצהרת בריאות שנתית, ויתור סודיות, טיפול ראשוני, הערכה פסיכוסוציאלית וקריטריונים", forms: ["annualHealth", "waiverMO", "firstAid", "psychosocial", "criteria"] },
  { id: "simplex", title: "ערכה חד־צדדית", hint: "מסמכים להבאה, טפסי משרד החינוך, טיפול תרופתי והצהרה", forms: ["docsToBring", "ministryHealth", "ministryWaiver", "ministryConsent", "medication", "medicationCommit", "statement"] },
  { id: "registration", title: "טופס רישום ושאלון", hint: "טופס רישום, שאלון הורים ומסמכים להבאה", forms: ["registration", "parentsQ", "docsToBring"] },
];

/** saved settings (app_settings "print_forms"): edited texts + disabled forms */
export interface PrintFormsSettings {
  texts?: Record<string, Record<string, string>>;
  disabled?: string[];
  /** name printed as the registrar ("שם הרשם"); empty = the user who prints */
  registrar?: string;
}
