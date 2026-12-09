import { useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useCrm } from "@/store/crmStore";
import { useCan } from "@/lib/session";
import { useRisk, RISK_TONE } from "@/lib/risk";
import { GRADE_LABEL } from "@/types/crm";
import { buildFollowUpMessage } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { WhatsAppActionButton } from "./WhatsAppActionButton";
import { cn } from "@/lib/utils";

/** Dashboard: candidates most likely to drop out — who to call today, and why. */
export const RiskPanel = ({ onOpenFamily, ids }: { onOpenFamily: (id: string) => void; ids?: Set<string> }) => {
  const risk = useRisk();
  const { getFamily } = useCrm();
  const can = useCan();
  const [all, setAll] = useState(false);

  const list = useMemo(
    () =>
      [...risk.entries()]
        .filter(([id, r]) => r.level !== "low" && (!ids || ids.has(id)))
        .sort((a, b) => b[1].score - a[1].score)
        .map(([id, r]) => ({ f: getFamily(id), r }))
        .filter((x): x is { f: NonNullable<typeof x.f>; r: typeof x.r } => !!x.f),
    [risk, ids, getFamily],
  );
  const high = list.filter((x) => x.r.level === "high").length;
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 5);

  return (
    <section className="card-elev p-5" data-testid="risk-panel">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h3 className="font-display text-lg font-bold flex items-center gap-2">
          <ShieldAlert size={18} className="text-rose-600" /> בסיכון לנשירה — כדאי להתקשר היום
        </h3>
        <span className="text-xs text-muted-foreground">
          {high} בסיכון גבוה · {list.length - high} בינוני
        </span>
      </div>
      <ul className="divide-y">
        {shown.map(({ f, r }) => (
          <li key={f.id} className="flex items-center gap-3 py-2" data-testid="risk-row">
            <span className={cn("shrink-0 text-xs font-bold rounded-md border px-1.5 py-0.5 tabular-nums", RISK_TONE[r.level])} title="ציון סיכון (0–100)">
              {r.score}
            </span>
            <button type="button" onClick={() => onOpenFamily(f.id)} className="flex-1 min-w-0 text-right">
              <div className="font-medium text-sm truncate">
                {f.studentName} <span className="text-muted-foreground font-normal">· {GRADE_LABEL[f.grade] ?? ""}</span>
              </div>
              <div className="text-xs text-muted-foreground truncate">{r.reasons.join(" · ")}</div>
            </button>
            {can.edit && (
              <WhatsAppActionButton
                fatherPhone={f.fatherPhone}
                motherPhone={f.motherPhone}
                message={(parent) => buildFollowUpMessage((parent === "father" ? f.fatherName : f.motherName) || f.parentNames || "הורים יקרים", f.studentName)}
                variant="card"
              />
            )}
          </li>
        ))}
      </ul>
      {list.length > 5 && (
        <Button variant="link" size="sm" className="px-0" onClick={() => setAll((x) => !x)}>
          {all ? "הצג פחות" : `הצג את כל ${list.length}`}
        </Button>
      )}
    </section>
  );
};
