export type Stage = "leads" | "meeting" | "documents" | "complete" | "persuasion";

export const STAGE_LABELS: Record<Stage, string> = {
  leads: "מתעניינים",
  meeting: "נקבעה פגישה",
  documents: "חסרים מסמכים",
  complete: "הרישום הושלם",
  persuasion: "תלמידים לשכנוע",
};

/** Active pipeline stages shown on the Kanban board. 'persuasion' is a side-track. */
export const STAGE_ORDER: Stage[] = ["leads", "meeting", "documents", "complete"];
export const ALL_STAGES: Stage[] = [...STAGE_ORDER, "persuasion"];

export type Grade = 6 | 7 | 8 | 9 | 10 | 11 | 12;

export const GRADE_LABEL: Record<Grade, string> = {
  6: "כיתה ו׳",
  7: "כיתה ז׳",
  8: "כיתה ח׳",
  9: "כיתה ט׳",
  10: "כיתה י׳",
  11: "כיתה יא׳",
  12: "כיתה יב׳",
};

export const composeFullName = (firstName?: string, lastName?: string, fallback?: string): string => {
  const a = (firstName ?? "").trim();
  const b = (lastName ?? "").trim();
  const full = [a, b].filter(Boolean).join(" ");
  return full || (fallback ?? "");
};

export const composeParentNames = (fatherName?: string, motherName?: string, fallback?: string): string => {
  const a = (fatherName ?? "").trim();
  const b = (motherName ?? "").trim();
  if (a && b) return `${a} ו${b}`;
  return a || b || (fallback ?? "");
};

/* ---------- Registration Track ---------- */

export type RegistrationTrack = "metivta" | "yeshiva_ketana" | "maor_israel";

export const REGISTRATION_TRACK_LABELS: Record<string, string> = {
  metivta: "מתיבתא",
  yeshiva_ketana: "ישיבה קטנה",
  maor_israel: "מאור ישראל",
};

export const REGISTRATION_TRACK_ORDER: RegistrationTrack[] = [
  "metivta",
  "yeshiva_ketana",
  "maor_israel",
];

/** Tailwind classes for the prominent track badge */
export const REGISTRATION_TRACK_BADGE: Record<string, string> = {
  metivta: "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-700",
  yeshiva_ketana: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700",
  maor_israel: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-100 dark:border-amber-700",
  afikei_or: "bg-pink-100 text-pink-800 border-pink-300 dark:bg-pink-900/40 dark:text-pink-200 dark:border-pink-700",
  midrasha: "bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/40 dark:text-violet-200 dark:border-violet-700",
  tzur_israel: "bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-cyan-900/40 dark:text-cyan-200 dark:border-cyan-700",
};

/* ---------- Family selection fields (drive dynamic doc list) ---------- */

export type FamilyStatus = "married" | "divorced" | "separated" | "single" | "single_father" | "widowed" | "unknown";
export const FAMILY_STATUS_LABELS: Record<FamilyStatus, string> = {
  married: "נשואים",
  divorced: "גרושים",
  separated: "פרודים",
  single: "חד הורית",
  single_father: "חד הורי",
  widowed: "אלמן/ה",
  unknown: "לא ידוע",
};
export const FAMILY_STATUS_ORDER: FamilyStatus[] = ["married", "divorced", "separated", "single", "single_father", "widowed", "unknown"];

export type Employment = "salaried" | "self_employed" | "unemployed" | "housewife" | "pensioner" | "other" | "na";
export const EMPLOYMENT_LABELS: Record<Employment, string> = {
  salaried: "שכיר/ה",
  self_employed: "עצמאי/ת",
  unemployed: "לא עובד/ת",
  housewife: "עקרת בית",
  pensioner: "פנסיונר/ית",
  other: "אחר",
  na: "לא רלוונטי",
};
export const EMPLOYMENT_ORDER: Employment[] = ["salaried", "self_employed", "unemployed", "pensioner", "other", "na"];
export const MOTHER_EMPLOYMENT_ORDER: Employment[] = ["salaried", "self_employed", "unemployed", "housewife", "pensioner", "other", "na"];

/* ---------- Phase 3: extra student-card fields (stored in students.details) ---------- */

export type Outcome = "in_process" | "accepted" | "rejected" | "not_suitable" | "studying" | "left";
export const OUTCOME_LABELS: Record<Outcome, string> = {
  in_process: "בתהליך",
  accepted: "התקבל",
  rejected: "לא התקבל",
  not_suitable: "לא מתאים",
  studying: "לומד",
  left: "עזב",
};
export const OUTCOME_ORDER: Outcome[] = ["in_process", "accepted", "rejected", "not_suitable", "studying", "left"];
export const OUTCOME_BADGE: Record<Outcome, string> = {
  in_process: "bg-muted text-muted-foreground",
  accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  not_suitable: "bg-orange-100 text-orange-800",
  studying: "bg-sky-100 text-sky-800",
  left: "bg-zinc-200 text-zinc-700",
};

/** Ready-made reasons per decision (free text is always allowed too). */
export const OUTCOME_REASONS: Partial<Record<Outcome, string[]>> = {
  accepted: ["עבר ראיון ומבחן", "התרשמות טובה בראיון", "המלצה של מחנך / רב", "אח / אחות במוסד"],
  rejected: ["רמה לימודית", "התנהגות / משמעת", "לא עבר את הראיון", "אין מקום בכיתה", "לא מתאים לאופי המוסד"],
  not_suitable: ["גיל / כיתה לא מתאימים", "לא מתאים לאופי המוסד", "מרחק מגורים", "צרכים שאין לנו מענה עבורם", "המשפחה בחרה מוסד אחר"],
  left: ["עבר למוסד אחר", "מעבר דירה", "חוסר שביעות רצון", "סיבות כלכליות", "הוצא מהמוסד"],
};

/** How an inquiry reached us. The first part is offered in the quick-intake dialog; the form ones are set automatically. */
export const INQUIRY_SOURCE_PICK = ["recruiter", "recommendation", "phone", "whatsapp", "walk_in", "event", "ad", "other"] as const;
export const INQUIRY_SOURCE_LABELS: Record<string, string> = {
  web_form: "מילאו טופס הרשמה",
  sibling_invite: "מילאו טופס בקישור אישי (אחים בדרך)",
  recruiter: "דרך פעיל",
  phone: "טלפון",
  whatsapp: "וואטסאפ",
  walk_in: "הגיע למשרד",
  recommendation: "חבר / המלצה",
  event: "כנס / ערב הורים",
  ad: "פרסום",
  other: "אחר",
};

/** Background questions of the inquiry card. */
export const PLACEMENT_LABELS: Record<string, string> = { no: "לא", yes: "כן", pending: "בתהליך" };
export const WELFARE_LABELS: Record<string, string> = { no: "לא", yes: "כן" };

const filled = (rows: [string, string | undefined][]) => rows.filter((r): r is [string, string] => !!r[1]);
/** Diagnoses, placement committee and health — that have a value, ready to show. */
export const healthRows = (f: Partial<Family>): [string, string][] =>
  filled([
    ["אבחונים", f.diagnoses],
    ["ועדת השמה", [f.placementCommittee && (PLACEMENT_LABELS[f.placementCommittee] ?? f.placementCommittee), f.placementDetail].filter(Boolean).join(" · ")],
    ["טיפול תרופתי", f.medication],
    ["אלרגיות", f.allergies],
  ]);
/** Welfare — a separate criterion, not related to diagnoses / placement. */
export const welfareRows = (f: Partial<Family>): [string, string][] =>
  filled([
    ["מוכרים ברווחה", f.welfareKnown && (WELFARE_LABELS[f.welfareKnown] ?? f.welfareKnown)],
    ["עו״ס", f.welfareNote],
  ]);
/** All background lines (health + welfare). */
export const backgroundRows = (f: Partial<Family>): [string, string][] => [...healthRows(f), ...welfareRows(f)];

/** A decision that ends the process: no more reminders or tasks for this student. */
export const isClosedOutcome = (f: { outcome?: string; isArchived?: boolean }) =>
  !!f.isArchived || f.outcome === "rejected" || f.outcome === "not_suitable" || f.outcome === "left";

/** Filled the parents' form themselves (web form / personal link). */
export const filledForm = (f: { source?: string }) => f.source === "web_form" || f.source === "sibling_invite";

/** Where the student came from, in words. */
export const sourceLabel = (f: { source?: string; inquirySource?: string }): string =>
  filledForm(f)
    ? INQUIRY_SOURCE_LABELS[f.source as string]
    : f.source === "inquiry"
      ? `פנייה של מתעניין${f.inquirySource ? ` · ${INQUIRY_SOURCE_LABELS[f.inquirySource] ?? f.inquirySource}` : ""}`
      : f.inquirySource
        ? INQUIRY_SOURCE_LABELS[f.inquirySource] ?? f.inquirySource
      : f.source === "old_system" || f.source === "lovable_import"
        ? "הועבר מהמערכת הקודמת"
        : f.source || "הוזן במשרד";

export const HMO_LABELS: Record<string, string> = { clalit: "כללית", maccabi: "מכבי", meuhedet: "מאוחדת", leumit: "לאומית" };
export const RELIGIOUS_LABELS: Record<string, string> = { haredi: "חרדי", dati_leumi: "דתי לאומי", mitchazek: "מתחזק", lo_dati: "לא דתי" };
export const GENDER_LABELS: Record<string, string> = { m: "זכר", f: "נקבה" };
export const CAMP_LABELS: Record<string, string> = { coming: "מגיע", not_coming: "לא מגיע" };

/** Keys stored in students.details (merged key-by-key on the server). */
export const DETAIL_KEYS = [
  "gender", "address", "zip", "mailAddress", "email", "homePhone", "studentMobile", "birthCountry", "aliyahDate", "hmo", "religious",
  "fatherIdNumber", "fatherBirthYear", "fatherSchoolYears", "fatherAddress", "fatherCity", "fatherWhatsapp",
  "motherIdNumber", "motherBirthYear", "motherSchoolYears", "motherAddress", "motherCity", "motherWhatsapp", "motherAvrech",
  "siblingsCount", "prevCity", "prevSchool", "prevSchoolSymbol", "prevGrade",
  "recruiterId", "outcome", "startDate", "endDate", "campStatus", "familyGroup",
  "outcomeReason", "outcomeNote", "outcomeAt", "outcomeBy", "inquirySource",
  "medication", "allergies", "placementCommittee", "placementDetail", "diagnoses", "welfareKnown", "welfareNote",
] as const;
export type DetailKey = (typeof DETAIL_KEYS)[number];
export type StudentDetails = Partial<Record<DetailKey, string | number | boolean | null>>;

/* ---------- Documents (dynamic) ---------- */

export interface RequiredDoc {
  key: string;
  label: string;
}

/** Document catalog: editable by admins (app_settings.documents_catalog). Keys are never removed, only switched off. */
export type DocMode = "always" | "optional" | "off";
export interface CatalogDoc extends RequiredDoc {
  mode: DocMode;
}
export const DEFAULT_DOCS_CATALOG: CatalogDoc[] = [
  { key: "id_card", label: "צילום תעודת זהות", mode: "always" },
  { key: "medical_summary", label: "סיכום מידע רפואי", mode: "always" },
  { key: "school_cert", label: 'תעודת ביה"ס', mode: "always" },
  { key: "bank_statements", label: 'תדפיסי עו"ש', mode: "always" },
  { key: "opt_diagnostics", label: "אבחונים", mode: "optional" },
  { key: "opt_eligibility", label: "ועדת זכאות ואיפיון", mode: "optional" },
  { key: "opt_residence", label: "אישור מגורים", mode: "optional" },
  { key: "opt_confidentiality", label: "ויתור סודיות", mode: "optional" },
  { key: "opt_standing_order", label: "הוראת קבע", mode: "optional" },
  { key: "opt_housing_cost", label: "אישור משכנתא / חוזה שכירות", mode: "optional" },
  { key: "opt_debts", label: "אישורים על חובות", mode: "optional" },
  { key: "opt_social_report", label: "דוח סוציאלי + אישור היכרות ברווחה", mode: "optional" },
  { key: "opt_hmo_card", label: 'כרטיס מגנטי קופ"ח', mode: "optional" },
];
let docsCatalog: CatalogDoc[] = DEFAULT_DOCS_CATALOG;
/** Merge the saved catalog with the defaults (new default docs appear automatically). */
export const setDocsCatalog = (saved?: CatalogDoc[] | null) => {
  const list = Array.isArray(saved) ? saved.filter((d) => d && d.key && d.label) : [];
  const keys = new Set(list.map((d) => d.key));
  docsCatalog = [...list, ...DEFAULT_DOCS_CATALOG.filter((d) => !keys.has(d.key))];
};
export const getDocsCatalog = () => docsCatalog;
/** Always-required documents */
export const getFixedDocs = (): RequiredDoc[] => docsCatalog.filter((d) => d.mode === "always");
/** Optional docs (added manually via "הוסף מסמך ייעודי") */
export const getOptionalDocs = (): RequiredDoc[] => docsCatalog.filter((d) => d.mode === "optional");
/** @deprecated use getFixedDocs() */
export const FIXED_DOCS: RequiredDoc[] = DEFAULT_DOCS_CATALOG.filter((d) => d.mode === "always");
/** @deprecated use getOptionalDocs() */
export const OPTIONAL_DOCS: RequiredDoc[] = DEFAULT_DOCS_CATALOG.filter((d) => d.mode === "optional");

const employmentDocs = (parent: "father" | "mother", emp: Employment, avrech: boolean): RequiredDoc[] => {
  const p = parent === "father" ? "אבא" : "אמא";
  const out: RequiredDoc[] = [];
  if (emp === "salaried") out.push({ key: `${parent}_payslips`, label: `תלושי משכורת - ${p}` });
  else if (emp === "self_employed") out.push({ key: `${parent}_self_tax`, label: `שומת מס - ${p}` });
  else if (emp === "unemployed") {
    out.push({ key: `${parent}_unemployed`, label: `מעמד לא עובד מביטוח לאומי - ${p}` });
    out.push({ key: `${parent}_benefits`, label: `ריכוז קצבאות - ${p}` });
  }
  if (avrech) out.push({ key: `${parent}_avrech_cert`, label: `אישור כולל - ${p}` });
  return out;
};

/** Compute the dynamic required-document list for a family. */
export const getRequiredDocuments = (f: {
  familyStatus?: FamilyStatus;
  fatherEmployment?: Employment;
  motherEmployment?: Employment;
  fatherAvrech?: boolean;
  motherAvrech?: boolean;
  optionalDocs?: string[];
}): RequiredDoc[] => {
  const list: RequiredDoc[] = [...getFixedDocs()];
  if (f.familyStatus === "divorced") {
    list.push({ key: "divorce_agreement", label: "הסכם גירושין" });
  }
  list.push(...employmentDocs("father", f.fatherEmployment ?? "na", !!f.fatherAvrech));
  list.push(...employmentDocs("mother", f.motherEmployment ?? "na", false));
  // Optional docs the user explicitly added
  for (const k of f.optionalDocs ?? []) {
    const def = docsCatalog.find((d) => d.key === k && d.mode !== "off");
    if (def && !list.some((x) => x.key === def.key)) list.push(def);
  }
  return list;
};

/* ---------- Stations ---------- */

export type StationKey = "forms" | "exam" | "social" | "principal" | "tour";

export const STATION_LABELS: Record<StationKey, string> = {
  forms: "מילוי טפסים",
  exam: "מבחן",
  social: 'ראיון עו"ס',
  principal: "ראיון מנהל",
  tour: "סיור",
};

export const STATION_ORDER: StationKey[] = ["forms", "exam", "social", "principal", "tour"];

export const emptyStations = (): Record<StationKey, boolean> => ({
  forms: false,
  exam: false,
  social: false,
  principal: false,
  tour: false,
});

/* ---------- RSVP ---------- */

export type RsvpStatus = "pending" | "confirmed" | "reschedule_requested";

/* ---------- Family ---------- */

export interface Family {
  id: string;
  /** Derived: `${firstName} ${lastName}`. Kept for backward compatibility. */
  studentName: string;
  firstName?: string;
  lastName?: string;
  studentId?: string;
  /** Legacy inline base64 photo (v1). New photos live in Storage → photoPath. */
  photoUrl?: string;
  /** Storage object path in the `student-photos` bucket (v2). */
  photoPath?: string;
  city?: string;
  grade: Grade;
  /** Derived from fatherName + motherName. Kept for backward compatibility. */
  parentNames: string;
  fatherName?: string;
  motherName?: string;
  /** Derived: fatherPhone (primary). Kept for backward compatibility. */
  phone: string;
  /** Derived: motherPhone (secondary). Kept for backward compatibility. */
  phone2?: string;
  fatherPhone?: string;
  motherPhone?: string;
  stage: Stage;

  // New conditional fields
  familyStatus?: FamilyStatus;
  fatherEmployment?: Employment;
  motherEmployment?: Employment;
  fatherAvrech?: boolean;
  motherAvrech?: boolean;
  optionalDocs?: string[]; // keys of OPTIONAL_DOCS user added

  /** Map of doc key -> received status. Keys correspond to dynamically computed required docs. */
  documents: Record<string, boolean>;
  stations: Record<StationKey, boolean>;
  registrationTrack?: RegistrationTrack;
  notes?: string;
  hesitationReason?: string;
  /** Archived students are hidden from all active views. */
  isArchived?: boolean;
  hasConfirmedAttendance?: boolean;
  rsvpStatus?: RsvpStatus;
  /** Uploaded scans per document key (Storage paths in `student-docs`). */
  files?: Record<string, DocFile[]>;
  /** Where the lead came from, e.g. "web_form" */
  source?: string;
  /** Secret token used in the parent RSVP link (from families.rsvp_token). */
  rsvpToken?: string;
  createdAt: string;
  // phase 3 details (see DETAIL_KEYS)
  gender?: string;
  address?: string;
  zip?: string;
  mailAddress?: string;
  email?: string;
  homePhone?: string;
  studentMobile?: string;
  birthCountry?: string;
  aliyahDate?: string;
  birthDate?: string;
  hmo?: string;
  religious?: string;
  fatherIdNumber?: string;
  fatherBirthYear?: number;
  fatherSchoolYears?: number;
  fatherAddress?: string;
  fatherCity?: string;
  fatherWhatsapp?: boolean;
  motherIdNumber?: string;
  motherBirthYear?: number;
  motherSchoolYears?: number;
  motherAddress?: string;
  motherCity?: string;
  motherWhatsapp?: boolean;
  siblingsCount?: number;
  prevCity?: string;
  prevSchool?: string;
  prevSchoolSymbol?: string;
  prevGrade?: string;
  recruiterId?: string;
  outcome?: Outcome;
  /** Why the decision was made (preset or free text) + extra note, when and by whom. */
  outcomeReason?: string;
  outcomeNote?: string;
  outcomeAt?: string;
  outcomeBy?: string;
  /** How the inquiry reached us (INQUIRY_SOURCE_LABELS). */
  inquirySource?: string;
  /** Background asked on the first call (the "inquiry card"). */
  medication?: string;
  allergies?: string;
  placementCommittee?: string;
  /** אפיון / סל: 55, 58, סל שעות אישי… */
  placementDetail?: string;
  welfareNote?: string;
  diagnoses?: string;
  welfareKnown?: string;
  startDate?: string;
  endDate?: string;
  campStatus?: string;
  familyGroup?: string;
  /** Last DB update timestamp (from row.updated_at). Used for persuasion staleness. */
  updatedAt?: string;
}

export interface DocFile {
  path: string;
  name: string;
  uploadedAt: string;
}

export interface Appointment {
  id: string;
  familyId: string;
  date: string;
  type: string;
}

export type EventKind = "registration" | "tour" | "interview" | "registration_day" | "other";
export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  registration: "פגישת רישום",
  tour: "סיור",
  interview: "ראיון",
  registration_day: "יום רישום",
  other: "אחר",
};
export const EVENT_KIND_COLOR: Record<EventKind, string> = {
  registration: "bg-primary/10 text-primary border-primary/30",
  tour: "bg-emerald-50 text-emerald-800 border-emerald-200",
  interview: "bg-violet-50 text-violet-800 border-violet-200",
  registration_day: "bg-amber-50 text-amber-800 border-amber-200",
  other: "bg-muted text-foreground border-border",
};
/** Every calendar event (registration meeting, tour, interview…). */
export interface CalendarEvent {
  id: string;
  familyId: string;
  kind: EventKind;
  date: string;
  type: string;
  attended: boolean | null;
  notes?: string | null;
}

/** Dot colour per stage (used by board, table, stats). */
export const STAGE_DOT: Record<Stage, string> = {
  leads: "bg-info",
  meeting: "bg-[hsl(270_60%_55%)]",
  documents: "bg-warning",
  complete: "bg-success",
  persuasion: "bg-rose-400",
};

/** Chart colour per stage (hex, for recharts). */
export const STAGE_HEX: Record<Stage, string> = {
  leads: "#3b8beb",
  meeting: "#8b5cf6",
  documents: "#f5a524",
  complete: "#22a06b",
  persuasion: "#f472b6",
};

export const TRACK_HEX: Record<string, string> = {
  metivta: "#3b82f6",
  yeshiva_ketana: "#10b981",
  maor_israel: "#f59e0b",
  afikei_or: "#ec4899",
  midrasha: "#8b5cf6",
  tzur_israel: "#06b6d4",
};

/** Docs that are still missing for a family (labels). */
export const getMissingDocuments = (f: Family): RequiredDoc[] =>
  getRequiredDocuments(f).filter((d) => !f.documents?.[d.key]);

export const stationsDoneCount = (f: Family): number =>
  STATION_ORDER.filter((k) => f.stations?.[k]).length;

/* ---------- Institutions (tracks) are a managed list; keep the label maps in sync ---------- */
const EXTRA_BADGES = [
  "bg-lime-100 text-lime-800 border-lime-300 dark:bg-lime-900/40 dark:text-lime-200 dark:border-lime-700",
  "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700",
  "bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-900/40 dark:text-teal-200 dark:border-teal-700",
  "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300 dark:bg-fuchsia-900/40 dark:text-fuchsia-200 dark:border-fuchsia-700",
];
const EXTRA_HEX = ["#84cc16", "#f97316", "#14b8a6", "#d946ef"];
/** Called once the institutions table is loaded: new institutions get labels, colours and a place in the order. */
export const setInstitutionNames = (list: { key: string; name: string; is_active: boolean; sort: number }[]) => {
  if (!list.length) return;
  let extra = 0;
  for (const i of list) {
    REGISTRATION_TRACK_LABELS[i.key] = i.name;
    if (!REGISTRATION_TRACK_BADGE[i.key]) REGISTRATION_TRACK_BADGE[i.key] = EXTRA_BADGES[extra % EXTRA_BADGES.length];
    if (!TRACK_HEX[i.key]) TRACK_HEX[i.key] = EXTRA_HEX[extra++ % EXTRA_HEX.length];
  }
  const active = [...list].filter((i) => i.is_active).sort((a, b) => a.sort - b.sort).map((i) => i.key as RegistrationTrack);
  REGISTRATION_TRACK_ORDER.splice(0, REGISTRATION_TRACK_ORDER.length, ...active);
};

/** Country of birth: Israel unless the office wrote something else. */
export const birthCountryOf = (f: Pick<Family, "birthCountry">) => f.birthCountry?.trim() || "ישראל";
