import type { Family } from "@/types/crm";

/** Page background: the institutions' letterheads (green = the colour one of the start-of-year updates), an official form scan, or a plain page. */
export type Letterhead = "gray" | "blue" | "green" | "none";

export interface FormPage {
  html: string;
  letterhead?: Letterhead;
  /** official form: page image (public/forms/bg/...) with fields placed over it */
  bg?: string;
  landscape?: boolean;
}

export type FormGroup = "registration" | "letters" | "consent" | "health" | "social" | "official";
export const FORM_GROUP_LABELS: Record<FormGroup, string> = {
  registration: "רישום",
  letters: "מכתבים",
  consent: "הסכמות ותקנון",
  health: "בריאות",
  social: 'עו"ס וראיונות',
  official: "טפסי משרד החינוך ובנק",
};

/** A piece of text the office can change (ניהול מערכת ← טפסים). Placeholders: {שם}, {שנה}, {מוסד}, {תאריך}. */
export interface TextBlock {
  key: string;
  label: string;
  default: string;
  rows?: number;
}

export interface FormDef {
  id: string;
  title: string;
  group: FormGroup;
  hint?: string;
  /** suggested for these institutions (track keys); empty = all */
  tracks?: string[];
  /** false = official form kept as the original (no Word export) */
  word?: boolean;
  texts?: TextBlock[];
  pages: (ctx: FormCtx) => FormPage[];
}

export interface ParentInfo {
  name: string;
  id: string;
  phone: string;
  birthYear: string;
  schoolYears: string;
  employment: string;
  address: string;
  city: string;
  avrech: boolean;
}

export interface FormCtx {
  f: Family;
  s: {
    first: string;
    last: string;
    full: string;
    id: string;
    gender: string;
    birth: string;
    birthHeb: string;
    birthCountry: string;
    aliyah: string;
    address: string;
    city: string;
    zip: string;
    fullAddress: string;
    homePhone: string;
    mobile: string;
    email: string;
    hmo: string;
    religious: string;
    grade: string;
    gradeLetter: string;
    siblings: string;
  };
  father: ParentInfo;
  mother: ParentInfo;
  familyStatus: string;
  prev: { school: string; city: string; grade: string };
  inst: { key: string; name: string; principal: string; phone: string };
  year: string;
  today: string;
  todayHeb: string;
  docs: { key: string; label: string; received: boolean }[];
  stations: { key: string; label: string; done: boolean }[];
  outcome: string;
  accepted: boolean | null;
  startDate: string;
  endDate: string;
  /** date of the registration meeting (פגישת רישום) */
  meetingDate: string;
  notes: string;
  recruiter: string;
  registrar: string;
  photo: string | null;
  /** editable text of the current form, placeholders already filled */
  t: (formId: string, key: string) => string;
}
