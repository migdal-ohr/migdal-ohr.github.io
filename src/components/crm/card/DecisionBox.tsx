import { useEffect, useState } from "react";
import { Gavel, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { logActivity } from "@/lib/activityLog";
import { useCrm } from "@/store/crmStore";
import { Family, OUTCOME_BADGE, OUTCOME_LABELS, OUTCOME_ORDER, OUTCOME_REASONS, Outcome } from "@/types/crm";

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("he-IL") : "");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const DateField = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <label className="space-y-1 text-xs font-semibold text-muted-foreground">
    <span>{label}</span>
    <div className="flex gap-1">
      <Input type="date" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-9" />
      <Button type="button" size="sm" variant="outline" className="h-9 px-2" onClick={() => onChange(today())}>
        היום
      </Button>
    </div>
  </label>
);

/** "Accepted or not, and why": decision + reason + note, with date and who decided. Editable with the students.status permission. */
export const DecisionBox = ({ family, className }: { family: Family; className?: string }) => {
  const { can, profile } = useSession();
  const { getFamily, updateFamily } = useCrm();
  const current = (family.outcome ?? "in_process") as Outcome;
  const [editing, setEditing] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(current);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editing) return;
    setOutcome(current);
    setReason(family.outcomeReason ?? "");
    setNote(family.outcomeNote ?? "");
    setStart(family.startDate ?? "");
    setEnd(family.endDate ?? "");
    // only when the editor opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const presets = OUTCOME_REASONS[outcome] ?? [];
  const reasons = reason.split(" · ").filter(Boolean);
  const toggleReason = (r: string) => setReason((reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r]).join(" · "));

  const save = async () => {
    const decided = outcome !== "in_process";
    const changed = outcome !== current;
    const patch: Partial<Family> = {
      outcome: decided ? outcome : undefined,
      outcomeReason: decided && reason.trim() ? reason.trim() : undefined,
      outcomeNote: decided && note.trim() ? note.trim() : undefined,
      outcomeAt: decided ? (changed || !family.outcomeAt ? new Date().toISOString() : family.outcomeAt) : undefined,
      outcomeBy: decided ? (changed || !family.outcomeBy ? profile?.full_name || profile?.email || "" : family.outcomeBy) : undefined,
      startDate: start || undefined,
      endDate: end || undefined,
    };
    // turned down / left: an open "asked for a new date" request is no longer relevant
    if ((outcome === "rejected" || outcome === "not_suitable" || outcome === "left") && family.rsvpStatus === "reschedule_requested") patch.rsvpStatus = "pending";
    setBusy(true);
    try {
      if (getFamily(family.id)) await updateFamily(family.id, patch);
      else {
        // opened from another year / principal-only view: write straight to the server
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) data[k] = v === undefined ? null : v;
        await api.patchFamily(family.id, data);
      }
      logActivity(
        "outcome_set",
        [
          decided ? `החלטה: ${OUTCOME_LABELS[outcome]} — ${family.studentName}${reason.trim() ? ` (${reason.trim()})` : ""}` : `בתהליך — ${family.studentName}`,
          start && `הגעה למוסד ${fmtDate(start)}`,
          end && `עזיבה ${fmtDate(end)}`,
        ]
          .filter(Boolean)
          .join(" · "),
        family.id,
      );
      toast.success("ההחלטה נשמרה");
      setEditing(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section data-testid="decision-box" className={cn("rounded-xl border border-border bg-card p-3 space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold text-sm">
          <Gavel size={16} className="text-primary" /> החלטת קבלה ותאריכים
        </h3>
        {can.status && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)} data-testid="decision-edit">
            <Pencil size={14} /> {current === "in_process" ? "רישום החלטה" : "עדכון"}
          </Button>
        )}
      </div>

      {!editing ? (
        <>
          {current === "in_process" ? (
            <p className="text-sm text-muted-foreground">עוד לא התקבלה החלטה.</p>
          ) : (
            <div className="space-y-1.5 text-sm" data-testid="decision-view">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-lg px-3 py-1 font-bold", OUTCOME_BADGE[current])}>{OUTCOME_LABELS[current]}</span>
                {(family.outcomeAt || family.outcomeBy) && (
                  <span className="text-xs text-muted-foreground">{[fmtDate(family.outcomeAt), family.outcomeBy].filter(Boolean).join(" · ")}</span>
                )}
              </div>
              {family.outcomeReason && (
                <p>
                  <span className="text-muted-foreground">סיבה: </span>
                  <span className="font-medium">{family.outcomeReason}</span>
                </p>
              )}
              {family.outcomeNote && <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-2">{family.outcomeNote}</p>}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 pt-1 text-center" data-testid="decision-dates">
            {[
              ["נכנס למערכת", fmtDate(family.createdAt)],
              ["הגעה למוסד", fmtDate(family.startDate)],
              ["עזיבה", fmtDate(family.endDate)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg bg-muted/40 px-2 py-1.5">
                <div className="text-[11px] text-muted-foreground">{l}</div>
                <div className={cn("text-sm font-semibold", !v && "text-muted-foreground font-normal")}>{v || "—"}</div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <Select
            value={outcome}
            onValueChange={(v) => {
              setOutcome(v as Outcome);
              // reasons belong to a decision: switching decision starts the reasons over
              setReason(v === current ? (family.outcomeReason ?? "") : "");
              if (v === "left" && !end) setEnd(today());
            }}
          >
            <SelectTrigger aria-label="החלטה">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OUTCOME_ORDER.map((o) => (
                <SelectItem key={o} value={o}>
                  {OUTCOME_LABELS[o]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {outcome !== "in_process" && (
            <>
              {presets.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-muted-foreground mb-1.5">למה? (אפשר לבחור כמה)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleReason(r)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          reasons.includes(r) ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 hover:bg-muted",
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <Textarea
                aria-label="פירוט ההחלטה"
                placeholder="פירוט: מה עלה בראיון, מי החליט, תנאים, מה נאמר להורים…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </>
          )}
          <div className="grid grid-cols-2 gap-2">
            <DateField label="תאריך הגעה למוסד" value={start} onChange={setStart} />
            <DateField label="תאריך עזיבה" value={end} onChange={setEnd} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={busy} data-testid="decision-save">
              {busy && <Loader2 size={14} className="animate-spin" />} שמירה
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
              ביטול
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};
