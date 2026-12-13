/** Everything a form may print about one student, already formatted. */
import { supabase } from "@/integrations/supabase/client";
import { api, isDemoMode } from "@/lib/api";
import { hebrewDate } from "@/lib/dates";
import {
  EMPLOYMENT_LABELS,
  FAMILY_STATUS_LABELS,
  Family,
  GENDER_LABELS,
  GRADE_LABEL,
  HMO_LABELS,
  OUTCOME_LABELS,
  REGISTRATION_TRACK_LABELS,
  birthCountryOf,
  RELIGIOUS_LABELS,
  STATION_LABELS,
  STATION_ORDER,
  getRequiredDocuments,
} from "@/types/crm";
import type { FormCtx, ParentInfo } from "./types";

export type FormTexts = Record<string, Record<string, string>>;
export interface CtxOptions {
  year: string;
  registrar: string;
  texts: FormTexts;
  defaults: Record<string, Record<string, string>>;
  institutions: { key: string; name: string; principal: string | null; phone: string | null }[];
  recruiters: { id: string; name: string }[];
}

const d = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));

const toDataUrl = async (url: string): Promise<string | null> => {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => res(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const photoOf = async (f: Family): Promise<string | null> => {
  if (f.photoUrl?.startsWith("data:")) return f.photoUrl;
  const url = f.photoPath ? await api.photoUrl(f.photoPath) : f.photoUrl;
  return url ? toDataUrl(url) : null;
};

const tourOf = async (f: Family): Promise<string> => {
  if (isDemoMode()) return "";
  const { data } = await supabase.from("appointments").select("starts_at, attended").eq("student_id", f.id).eq("kind", "tour").order("starts_at", { ascending: false }).limit(1);
  return d((data as { starts_at: string }[] | null)?.[0]?.starts_at);
};

const parent = (f: Family, p: "father" | "mother"): ParentInfo => {
  const r = f as unknown as Record<string, unknown>;
  const emp = r[`${p}Employment`] as keyof typeof EMPLOYMENT_LABELS | undefined;
  return {
    name: str(r[`${p}Name`]),
    id: str(r[`${p}IdNumber`]),
    phone: str(r[`${p}Phone`]),
    birthYear: str(r[`${p}BirthYear`]),
    schoolYears: str(r[`${p}SchoolYears`]),
    employment: emp && emp !== "na" ? EMPLOYMENT_LABELS[emp] ?? "" : "",
    address: str(r[`${p}Address`]),
    city: str(r[`${p}City`]),
    avrech: !!r[`${p}Avrech`],
  };
};

export const fillPlaceholders = (text: string, ctx: Pick<FormCtx, "s" | "year" | "inst" | "today">) =>
  text
    .replace(/\{שם\}/g, ctx.s.full)
    .replace(/\{שם פרטי\}/g, ctx.s.first)
    .replace(/\{שנה\}/g, ctx.year)
    .replace(/\{מוסד\}/g, ctx.inst.name)
    .replace(/\{תאריך\}/g, ctx.today);

export const buildCtx = async (f: Family, o: CtxOptions): Promise<FormCtx> => {
  const [photo, tourDate] = await Promise.all([photoOf(f), tourOf(f).catch(() => "")]);
  const instRow = o.institutions.find((i) => i.key === f.registrationTrack);
  const now = new Date();
  const docs = getRequiredDocuments(f).map((x) => ({ key: x.key, label: x.label, received: !!f.documents?.[x.key] }));
  const outcome = f.outcome ?? "in_process";
  const ctx: FormCtx = {
    f,
    s: {
      first: str(f.firstName),
      last: str(f.lastName),
      full: f.studentName,
      id: str(f.studentId),
      gender: f.gender ? GENDER_LABELS[f.gender] ?? "" : "",
      birth: d(f.birthDate),
      birthHeb: f.birthDate ? hebrewDate(new Date(f.birthDate)) : "",
      birthCountry: birthCountryOf(f),
      aliyah: d(f.aliyahDate),
      address: str(f.address),
      city: str(f.city),
      zip: str(f.zip),
      fullAddress: [f.address, f.city].filter(Boolean).join(", "),
      homePhone: str(f.homePhone),
      mobile: str(f.studentMobile),
      email: str(f.email),
      hmo: f.hmo ? HMO_LABELS[f.hmo] ?? "" : "",
      religious: f.religious ? RELIGIOUS_LABELS[f.religious] ?? "" : "",
      grade: GRADE_LABEL[f.grade] ?? "",
      gradeLetter: (GRADE_LABEL[f.grade] ?? "").replace("כיתה ", ""),
      siblings: str(f.siblingsCount),
    },
    father: parent(f, "father"),
    mother: parent(f, "mother"),
    familyStatus: f.familyStatus ? FAMILY_STATUS_LABELS[f.familyStatus] ?? "" : "",
    prev: { school: str(f.prevSchool), city: str(f.prevCity), grade: str(f.prevGrade) },
    inst: {
      key: str(f.registrationTrack),
      name: instRow?.name ?? (f.registrationTrack ? REGISTRATION_TRACK_LABELS[f.registrationTrack] ?? "" : ""),
      principal: str(instRow?.principal),
      phone: str(instRow?.phone),
    },
    year: o.year,
    today: d(now.toISOString()),
    todayHeb: hebrewDate(now),
    docs,
    stations: STATION_ORDER.map((k) => ({ key: k, label: STATION_LABELS[k], done: !!f.stations?.[k] })),
    outcome: outcome === "in_process" ? "" : OUTCOME_LABELS[outcome] ?? "",
    accepted: outcome === "accepted" || outcome === "studying" ? true : outcome === "rejected" ? false : null,
    startDate: d(f.startDate),
    endDate: d(f.endDate),
    tourDate,
    notes: str(f.notes),
    recruiter: o.recruiters.find((r) => r.id === f.recruiterId)?.name ?? "",
    registrar: o.registrar,
    photo,
    t: () => "",
  };
  ctx.t = (formId, key) => fillPlaceholders(o.texts[formId]?.[key] ?? o.defaults[formId]?.[key] ?? "", ctx);
  return ctx;
};
