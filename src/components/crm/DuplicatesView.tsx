import { useMemo, useState } from "react";
import { CheckCircle2, Copy, Loader2, Merge, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCan } from "@/lib/session";
import { useCrm } from "@/store/crmStore";
import { dismissGroup, mergeStudents, richness, useDuplicateGroups } from "@/lib/duplicates";
import { refreshRisk } from "@/lib/risk";
import { Family, GRADE_LABEL, OUTCOME_LABELS, REGISTRATION_TRACK_LABELS, STAGE_LABELS, getRequiredDocuments, sourceLabel } from "@/types/crm";

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("he-IL") : "");

/** "כרטיסים כפולים": the same student entered twice — pick the card to keep and merge the others into it. */
export const DuplicatesView = ({ onOpenFamily }: { onOpenFamily: (id: string) => void }) => {
  const groups = useDuplicateGroups();
  return (
    <div className="space-y-5 max-w-5xl" data-testid="duplicates-view">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2">
          <Copy className="text-primary" /> כרטיסים כפולים
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          תלמידים שנראה שנכנסו למערכת פעמיים. בוחרים איזה כרטיס להשאיר ולוחצים "איחוד": כל הפרטים החסרים, הפגישות, השיחות והמסמכים עוברים אליו, והכרטיס השני
          עובר לארכיון (לא נמחק). אם זה לא אותו תלמיד (למשל תאומים), לוחצים "לא כפולים".
        </p>
      </header>
      {groups.length === 0 ? (
        <div className="card-elev p-8 text-center text-muted-foreground">
          <CheckCircle2 className="mx-auto mb-2 text-success" size={32} />
          אין כרטיסים כפולים השנה.
        </div>
      ) : (
        <>
          <p className="text-sm font-semibold">{groups.length} תלמידים עם יותר מכרטיס אחד</p>
          {groups.map((g) => (
            <DupGroup key={g.map((f) => f.id).sort().join(",")} group={g} onOpenFamily={onOpenFamily} />
          ))}
        </>
      )}
    </div>
  );
};

const DupGroup = ({ group, onOpenFamily }: { group: Family[]; onOpenFamily: (id: string) => void }) => {
  const can = useCan();
  const { reload, getAppointment } = useCrm();
  const best = useMemo(() => [...group].sort((a, b) => richness(b) - richness(a))[0].id, [group]);
  const [keep, setKeep] = useState(best);
  const [busy, setBusy] = useState<"merge" | "dismiss" | null>(null);

  const merge = async () => {
    const drops = group.filter((f) => f.id !== keep);
    if (!confirm(`לאחד ${drops.length === 1 ? "את הכרטיס השני" : `${drops.length} כרטיסים`} לתוך הכרטיס שנבחר? הכרטיס הכפול יעבור לארכיון.`)) return;
    setBusy("merge");
    try {
      for (const d of drops) await mergeStudents(keep, d.id);
      refreshRisk();
      await reload();
      toast.success("הכרטיסים אוחדו", { action: { label: "פתיחת הכרטיס", onClick: () => onOpenFamily(keep) } });
    } catch (e) {
      toast.error("האיחוד נכשל: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(null);
    }
  };
  const dismiss = async () => {
    setBusy("dismiss");
    try {
      await dismissGroup(group.map((f) => f.id));
      toast.success("סומן: לא אותו תלמיד");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };

  const rows: [string, (f: Family) => string][] = [
    ["ת״ז", (f) => f.studentId ?? ""],
    ["כיתה", (f) => GRADE_LABEL[f.grade]],
    ["מוסד", (f) => (f.registrationTrack ? (REGISTRATION_TRACK_LABELS[f.registrationTrack] ?? f.registrationTrack) : "")],
    ["שלב", (f) => STAGE_LABELS[f.stage]],
    ["החלטה", (f) => (f.outcome && f.outcome !== "in_process" ? OUTCOME_LABELS[f.outcome] : "")],
    ["אבא", (f) => [f.fatherName, f.fatherPhone].filter(Boolean).join(" · ")],
    ["אמא", (f) => [f.motherName, f.motherPhone].filter(Boolean).join(" · ")],
    ["עיר", (f) => f.city ?? ""],
    [
      "מסמכים",
      (f) => {
        const req = getRequiredDocuments(f);
        const files = Object.values(f.files ?? {}).reduce((n, l) => n + (l?.length ?? 0), 0);
        return `${req.filter((d) => f.documents?.[d.key]).length}/${req.length}${files ? ` · ${files} קבצים` : ""}`;
      },
    ],
    [
      "פגישה",
      (f) => {
        const a = getAppointment(f.id);
        return [a && new Date(a.date).toLocaleDateString("he-IL"), f.rsvpStatus === "reschedule_requested" && "ביקש מועד חדש", f.rsvpStatus === "confirmed" && "אישר הגעה"]
          .filter(Boolean)
          .join(" · ");
      },
    ],
    ["דרך הגעה", (f) => sourceLabel(f)],
    ["נכנס למערכת", (f) => fmtDate(f.createdAt)],
  ];

  return (
    <section className="card-elev p-4 space-y-3" data-testid="dup-group">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="w-24" />
              {group.map((f) => (
                <th key={f.id} className="text-right p-2 align-top min-w-[180px]">
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-xl border-2 p-2 cursor-pointer",
                      keep === f.id ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted",
                    )}
                  >
                    <input type="radio" name={`keep-${group[0].id}`} checked={keep === f.id} onChange={() => setKeep(f.id)} className="mt-1" aria-label={`להשאיר את ${f.studentName}`} />
                    <span>
                      <button type="button" className="font-bold hover:underline text-right" onClick={() => onOpenFamily(f.id)}>
                        {f.studentName}
                      </button>
                      <span className={cn("block text-xs font-semibold", keep === f.id ? "text-primary" : "text-muted-foreground")}>
                        {keep === f.id ? "הכרטיס שנשאר" : "יאוחד ויעבור לארכיון"}
                      </span>
                    </span>
                  </label>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, get]) => {
              const vals = group.map(get);
              const differ = new Set(vals.filter(Boolean)).size > 1;
              return (
                <tr key={label} className="border-t border-border/60">
                  <td className="p-2 text-muted-foreground whitespace-nowrap">{label}</td>
                  {vals.map((v, i) => (
                    <td key={group[i].id} className={cn("p-2", differ && v && "font-semibold text-amber-700 dark:text-amber-300")}>
                      {v || <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {can.edit && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={merge} disabled={!!busy} data-testid="dup-merge">
            {busy === "merge" ? <Loader2 className="animate-spin" size={16} /> : <Merge size={16} />} איחוד לכרטיס שנבחר
          </Button>
          <Button variant="outline" onClick={dismiss} disabled={!!busy} data-testid="dup-dismiss">
            {busy === "dismiss" ? <Loader2 className="animate-spin" size={16} /> : <X size={16} />} לא כפולים
          </Button>
        </div>
      )}
    </section>
  );
};
