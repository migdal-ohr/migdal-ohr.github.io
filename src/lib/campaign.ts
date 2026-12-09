/** "אחים בדרך": families that were with us and probably have a child reaching registration age now. */
import { supabase } from "@/integrations/supabase/client";
import { getInstitution, publicBaseUrl } from "@/lib/whatsapp";
import { familyInviteToken } from "@/lib/publicForm";

export type CampaignStatus = "todo" | "contacted" | "interested" | "no_answer" | "not_relevant";
export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  todo: "עוד לא פנינו",
  contacted: "פנינו",
  interested: "מעוניינים",
  no_answer: "לא עונים",
  not_relevant: "לא רלוונטי",
};
export const CAMPAIGN_STATUS_TONE: Record<CampaignStatus, string> = {
  todo: "bg-muted text-muted-foreground",
  contacted: "bg-info-soft text-info",
  interested: "bg-success-soft text-success",
  no_answer: "bg-warning-soft text-warning-foreground",
  not_relevant: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export interface CampaignKid {
  n: string | null; // first name
  y: string | null; // school year id
  t: string | null; // track
  o: string | null; // outcome
  b: string | null; // birth date
  id: string;
}
export interface CampaignRow {
  key: string;
  lastName: string | null;
  fatherName: string | null;
  motherName: string | null;
  fatherPhone: string | null;
  motherPhone: string | null;
  city: string | null;
  latestId: string;
  kids: CampaignKid[];
  kidsCount: number;
  siblingsCount: number | null;
  unknownKids: number | null;
  gap: number | null;
  youngest: string | null;
  knownYoung: { n: string; b: string | null; g: string | null }[] | null;
  knownYoungInAge: boolean;
  score: number;
  registered: boolean;
  status: CampaignStatus | null;
  note: string | null;
  statusAt: string | null;
}

export type Priority = "high" | "medium" | "low";
export const priorityOf = (r: CampaignRow): Priority => (r.score >= 70 ? "high" : r.score >= 45 ? "medium" : "low");
export const PRIORITY_LABEL: Record<Priority, string> = { high: "עדיפות גבוהה", medium: "עדיפות בינונית", low: "עדיפות נמוכה" };

export const loadCampaign = async (yearId: string): Promise<CampaignRow[]> => {
  const { data, error } = await supabase.rpc("sibling_campaign_rows" as never, { p_year: yearId } as never);
  if (error) throw error;
  return (data ?? []) as unknown as CampaignRow[];
};

export const saveCampaignStatus = async (key: string, yearId: string, status: CampaignStatus, note?: string | null) => {
  const { error } = await supabase
    .from("sibling_campaign" as never)
    .upsert({ family_key: key, school_year_id: yearId, status, note: note ?? null, updated_at: new Date().toISOString() } as never, {
      onConflict: "family_key,school_year_id",
    });
  if (error) throw error;
};

export const familyRegisterLink = async (key: string) => `${publicBaseUrl()}/register?f=${encodeURIComponent(await familyInviteToken(key))}`;

/** Why this family is on the list — in plain words. */
export const campaignReason = (r: CampaignRow): string => {
  if (r.knownYoungInAge && r.knownYoung?.length) return `ידוע לנו על ${r.knownYoung.map((k) => k.n).join(", ")} — מגיע/ה עכשיו לגיל רישום`;
  const parts: string[] = [];
  if (r.youngest) parts.push(`הצעיר שהכרנו נולד ב-${new Date(r.youngest).getFullYear()}`);
  if (r.siblingsCount) parts.push(`לפי הכרטיס ${r.siblingsCount} אחים, ${r.kidsCount === 1 ? "ילד אחד מוכר" : `${r.kidsCount} מוכרים`} לנו`);
  return parts.join(" · ");
};

export const buildSiblingMessage = (parentName: string, kidName: string | null, yearName: string, link: string) => {
  const inst = getInstitution();
  return (
    `שלום ${parentName},\n` +
    `כאן צוות הרישום של ${inst.name}.${kidName ? ` שמחנו מאוד ללוות את ${kidName} אצלנו.` : ""}\n\n` +
    `רצינו לשאול — יש לכם ילד או ילדה שעולים לכיתה ו׳ או ז׳? נשמח לספר לכם על ההרשמה לשנה״ל ${yearName}.\n\n` +
    `להרשמה מהירה (חלק מהפרטים כבר אצלנו):\n${link}\n\n` +
    `בברכה,\n${inst.signature}`
  );
};
