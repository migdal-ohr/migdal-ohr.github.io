import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, HeartPulse, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCrm } from "@/store/crmStore";
import { onlyDigits } from "@/lib/validation";
import { Family, GRADE_LABEL, OUTCOME_LABELS, Outcome, STAGE_LABELS, backgroundRows } from "@/types/crm";

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("he-IL") : "");

const TONE: Partial<Record<Outcome, string>> = {
  accepted: "bg-emerald-600 text-white",
  studying: "bg-sky-600 text-white",
  rejected: "bg-rose-600 text-white",
  not_suitable: "bg-orange-500 text-white",
  left: "bg-zinc-600 text-white",
};

/** Big strip at the very top of the card: accepted or not, why, when. */
export const OutcomeBanner = ({ family }: { family: Family }) => {
  const o = (family.outcome ?? "in_process") as Outcome;
  if (o === "in_process") return null;
  const good = o === "accepted" || o === "studying";
  const Icon = good ? CheckCircle2 : XCircle;
  return (
    <div className={cn("flex items-start gap-2 px-5 py-2.5 text-sm", TONE[o])} data-testid="card-outcome-banner">
      <Icon size={20} className="shrink-0 mt-0.5" />
      <div className="min-w-0">
        <div className="font-bold text-base leading-tight">{OUTCOME_LABELS[o]}</div>
        <div className="opacity-90 text-xs mt-0.5">
          {[family.outcomeReason, fmtDate(family.outcomeAt), family.outcomeBy].filter(Boolean).join(" · ")}
          {o === "left" && family.endDate ? ` · עזב ב-${fmtDate(family.endDate)}` : ""}
          {good && family.startDate ? ` · הגיע למוסד ${fmtDate(family.startDate)}` : ""}
        </div>
      </div>
    </div>
  );
};

/** Health, welfare and commute answers from the inquiry card. */
export const BackgroundBox = ({ family }: { family: Family }) => {
  const rows = backgroundRows(family);
  if (!rows.length) return null;
  return (
    <section className="rounded-xl border border-border bg-card p-3" data-testid="card-background">
      <h3 className="flex items-center gap-2 font-semibold text-sm mb-2">
        <HeartPulse size={16} className="text-primary" /> בריאות, רווחה והגעה
      </h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([l, v]) => (
          <div key={l} className="flex gap-2">
            <dt className="text-muted-foreground shrink-0">{l}:</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const phoneKey = (p?: string) => onlyDigits(p).replace(/^972/, "0").slice(-9);
const squash = (s?: string) => (s ?? "").replace(/[\s"'״׳-]/g, "");

/** Another card that is probably the same student (two imports, typed twice…). */
export const useLikelyDuplicates = (family: Family | null | undefined) => {
  const { families } = useCrm();
  return useMemo(() => {
    if (!family) return [];
    const last = squash(family.lastName);
    const first = squash(family.firstName);
    const id = onlyDigits(family.studentId);
    const phones = [family.fatherPhone, family.motherPhone].map(phoneKey).filter((p) => p.length >= 9);
    return families.filter((x) => {
      if (x.id === family.id || squash(x.lastName) !== last) return false;
      if (id.length >= 5 && onlyDigits(x.studentId) === id) return true;
      const xf = squash(x.firstName);
      const sameName = !!first && !!xf && (xf === first || xf.startsWith(first) || first.startsWith(xf));
      const samePhone = [x.fatherPhone, x.motherPhone].map(phoneKey).some((p) => p.length >= 9 && phones.includes(p));
      return sameName && (samePhone || x.grade === family.grade);
    });
  }, [families, family]);
};

export const DuplicateWarning = ({ family, onOpenFamily }: { family: Family; onOpenFamily?: (id: string) => void }) => {
  const dupes = useLikelyDuplicates(family);
  if (!dupes.length) return null;
  return (
    <div className="mx-5 mt-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 text-sm" data-testid="card-duplicate">
      <div className="font-semibold flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
        <AlertTriangle size={15} /> נראה שיש לתלמיד הזה כרטיס נוסף
      </div>
      <p className="text-xs text-amber-900/80 dark:text-amber-200/80 mt-0.5">כדאי להשאיר כרטיס אחד ולהעביר את השני לארכיון, כדי שתזכורות לא יגיעו פעמיים.</p>
      <ul className="mt-2 space-y-1.5">
        {dupes.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0">
              <b>{d.studentName}</b> · {GRADE_LABEL[d.grade]} · {STAGE_LABELS[d.stage]}
              {d.outcome && d.outcome !== "in_process" ? ` · ${OUTCOME_LABELS[d.outcome]}` : ""}
              {d.rsvpStatus === "reschedule_requested" ? " · ביקש מועד חדש" : ""}
            </span>
            {onOpenFamily && (
              <Button size="sm" variant="outline" onClick={() => onOpenFamily(d.id)}>
                פתיחה
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
