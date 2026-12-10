/**
 * Dropout risk ("בסיכון לנשירה"): a simple, explainable score per active candidate.
 * Signals: time without contact, a meeting that passed or was missed, a stuck stage, hesitation, missing documents.
 */
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useCrm } from "@/store/crmStore";
import { getMissingDocuments, type Family } from "@/types/crm";

/** [lastLog, lastPastMeeting, nextMeeting, missedMeetings, lastActivity] per student id */
type Signal = [string | null, string | null, string | null, number, string | null];
export type RiskLevel = "high" | "medium" | "low";
export interface Risk {
  score: number;
  level: RiskLevel;
  reasons: string[];
}

const cache = new Map<string, { at: number; p: Promise<Map<string, Signal>> }>();
const loadSignals = (yearId: string): Promise<Map<string, Signal>> => {
  if (isDemoMode()) return Promise.resolve(new Map());
  const hit = cache.get(yearId);
  if (hit && Date.now() - hit.at < 3 * 60_000) return hit.p;
  const p = Promise.resolve(supabase.rpc("risk_signals" as never, { p_year: yearId } as never)).then(({ data, error }) => {
    if (error) throw error;
    return new Map(Object.entries((data ?? {}) as Record<string, Signal>));
  });
  p.catch(() => cache.delete(yearId));
  cache.set(yearId, { at: Date.now(), p });
  return p;
};
export const refreshRisk = () => cache.clear();

/**
 * Keeping-in-touch timers ("N days without contact", "still no meeting", "documents missing for N days")
 * run only for students who entered the system from this moment on. Earlier students came from the old
 * systems without a contact history, so their timers would only be noise.
 */
export const CONTACT_TRACKING_SINCE = "2026-12-10T12:55:00Z";
export const contactTracked = (f: Pick<Family, "createdAt">) => !!f.createdAt && +new Date(f.createdAt) >= +new Date(CONTACT_TRACKING_SINCE);

const DONE_OUTCOMES = new Set(["accepted", "studying", "rejected", "not_suitable", "left"]);
const days = (iso?: string | null) => (iso ? Math.floor((Date.now() - +new Date(iso)) / 86_400_000) : null);
const latest = (...xs: (string | null | undefined)[]) =>
  xs.filter((x): x is string => !!x).sort((a, b) => +new Date(b) - +new Date(a))[0] ?? null;

/** null = not an active candidate (finished, decided, archived). */
export const computeRisk = (f: Family, s?: Signal): Risk | null => {
  if (f.isArchived || f.stage === "complete" || DONE_OUTCOMES.has(f.outcome ?? "")) return null;
  const [lastLog, lastMeeting, nextMeeting, missed, lastActivity] = s ?? [null, null, null, 0, null];
  const reasons: string[] = [];
  let score = 0;
  const timed = contactTracked(f);

  // last sign of life: a logged call/note, a meeting, or something the staff did on the card (bulk data fixes don't count)
  const touch = latest(lastLog, lastMeeting, lastActivity, f.createdAt);
  const quiet = days(touch);
  const quietText = (d: number) => (d > 180 ? "חודשים בלי קשר" : `${d} ימים בלי קשר`);
  if (!timed) {
    // no keeping-in-touch timers for students from before the tracking started
  } else if (quiet !== null && quiet > 30) {
    score += 30; // on its own: "worth a look", not "high" — the old system kept no contact history
    reasons.push(quietText(quiet));
  } else if (quiet !== null && quiet > 14) {
    score += 15;
    reasons.push(quietText(quiet));
  }

  if (missed > 0) {
    score += 25;
    reasons.push(missed > 1 ? `לא הגיעו ל-${missed} פגישות` : "לא הגיעו לפגישה");
  }
  if (f.rsvpStatus === "reschedule_requested") {
    score += 20;
    reasons.push("ביקשו מועד חדש ועוד לא נקבע");
  }

  const still = days(latest(lastActivity, f.createdAt));
  if (timed && f.stage === "leads" && !nextMeeting && still !== null && still > 21) {
    score += 10;
    reasons.push("עדיין בלי פגישה");
  }
  if (f.stage === "meeting" && !nextMeeting && lastMeeting) {
    score += 25;
    reasons.push("הפגישה עברה ולא התקדמו");
  }
  if (f.stage === "persuasion") {
    score += 25;
    reasons.push(f.hesitationReason ? `מתלבטים: ${f.hesitationReason}` : "מתלבטים");
  } else if (f.hesitationReason) {
    score += 15;
    reasons.push(`סיבת היסוס: ${f.hesitationReason}`);
  }
  if (timed && f.stage === "documents" && still !== null && still > 14) {
    const missing = getMissingDocuments(f).length;
    if (missing >= 3) {
      score += 15;
      reasons.push(`חסרים ${missing} מסמכים כבר ${still} ימים`);
    }
  }
  if (!f.fatherPhone && !f.motherPhone && !f.phone) {
    score += 10;
    reasons.push("אין טלפון");
  }
  if (nextMeeting) score -= 15; // a meeting is booked — they are engaged

  score = Math.max(0, Math.min(100, score));
  const level: RiskLevel = score >= 50 ? "high" : score >= 30 ? "medium" : "low";
  return { score, level, reasons };
};

/** Risk for every student of the selected year (id → risk). Empty until the signals load. */
export const useRisk = (): Map<string, Risk> => {
  const { yearId } = useSession();
  const { families } = useCrm();
  const [signals, setSignals] = useState<Map<string, Signal> | null>(null);
  useEffect(() => {
    if (!yearId) return;
    let alive = true;
    loadSignals(yearId).then(
      (m) => alive && setSignals(m),
      () => alive && setSignals(new Map()),
    );
    return () => {
      alive = false;
    };
  }, [yearId]);
  return useMemo(() => {
    const out = new Map<string, Risk>();
    if (!signals) return out;
    for (const f of families) {
      const r = computeRisk(f, signals.get(f.id));
      if (r) out.set(f.id, r);
    }
    return out;
  }, [families, signals]);
};

export const RISK_LABEL: Record<RiskLevel, string> = { high: "סיכון גבוה", medium: "סיכון בינוני", low: "סיכון נמוך" };
export const RISK_TONE: Record<RiskLevel, string> = {
  high: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-700",
  medium: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-100 dark:border-amber-700",
  low: "bg-muted text-muted-foreground border-border",
};
