import { useCallback, useEffect, useMemo, useState } from "react";
import { Heart, Loader2, MessageCircle, Phone, Search, Send, UserPlus, CheckCircle2, ChevronDown, Download, Link2 } from "lucide-react";
import { toast } from "sonner";
import { useSession, useCan } from "@/lib/session";
import { isDemoMode } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatPhone, waLink } from "@/lib/whatsapp";
import { logActivity } from "@/lib/activityLog";
import { OUTCOME_LABELS, REGISTRATION_TRACK_LABELS, type Family, type Outcome } from "@/types/crm";
import {
  CAMPAIGN_STATUS_LABEL,
  CAMPAIGN_STATUS_TONE,
  PRIORITY_LABEL,
  buildSiblingMessage,
  campaignReason,
  familyRegisterLink,
  loadCampaign,
  priorityOf,
  saveCampaignStatus,
  type CampaignRow,
  type CampaignStatus,
  type Priority,
} from "@/lib/campaign";
import { downloadSheet } from "./stats/Reports";

interface Props {
  onOpenFamily: (id: string) => void;
  /** open the new-student form with the family's details already filled */
  onAddSibling?: (prefill: Partial<Family>) => void;
}

const PAGE = 40;
const PRIO_TONE: Record<Priority, string> = {
  high: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  medium: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
  low: "bg-muted text-muted-foreground",
};

export const SiblingsCampaign = ({ onOpenFamily, onAddSibling }: Props) => {
  const { yearId, selectedYear, years } = useSession();
  const can = useCan();
  const [rows, setRows] = useState<CampaignRow[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [prio, setPrio] = useState<"all" | Priority>("high");
  const [status, setStatus] = useState<"all" | CampaignStatus>("todo");
  const [shown, setShown] = useState(PAGE);
  const [showRegistered, setShowRegistered] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const yearName = selectedYear?.name ?? "";
  const yearNames = useMemo(() => new Map(years.map((y) => [y.id, y.name])), [years]);

  const load = useCallback(() => {
    if (!yearId || isDemoMode()) return;
    setError("");
    loadCampaign(yearId).then(setRows, (e) => setError(String(e?.message ?? e)));
  }, [yearId]);
  useEffect(load, [load]);

  const open = useMemo(() => (rows ?? []).filter((r) => !r.registered), [rows]);
  const registered = useMemo(() => (rows ?? []).filter((r) => r.registered), [rows]);
  const kpi = useMemo(
    () => ({
      total: open.length,
      high: open.filter((r) => priorityOf(r) === "high").length,
      contacted: open.filter((r) => r.status && r.status !== "todo").length,
      interested: open.filter((r) => r.status === "interested").length,
    }),
    [open],
  );

  const list = useMemo(() => {
    const s = q.trim();
    return open.filter(
      (r) =>
        (prio === "all" || priorityOf(r) === prio) &&
        (status === "all" || (r.status ?? "todo") === status) &&
        (!s || [r.lastName, r.fatherName, r.motherName, r.city, ...r.kids.map((k) => k.n)].some((x) => x?.includes(s))),
    );
  }, [open, q, prio, status]);
  useEffect(() => setShown(PAGE), [q, prio, status]);

  const setRowStatus = async (r: CampaignRow, st: CampaignStatus) => {
    if (!yearId) return;
    try {
      await saveCampaignStatus(r.key, yearId, st, r.note);
      setRows((all) => (all ?? []).map((x) => (x.key === r.key ? { ...x, status: st, statusAt: new Date().toISOString() } : x)));
    } catch (e) {
      toast.error("השמירה נכשלה: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  /** Opens WhatsApp with a personal message + the family's registration link, and marks the family as contacted. */
  const sendWhatsApp = async (r: CampaignRow, who: "father" | "mother") => {
    const phone = (who === "father" ? r.fatherPhone : r.motherPhone) ?? "";
    if (!phone) return;
    const win = window.open("", "_blank"); // opened now (user click) so the browser does not block it
    setBusyKey(r.key);
    try {
      const link = await familyRegisterLink(r.key);
      const parent = (who === "father" ? r.fatherName : r.motherName) || "הורים יקרים";
      const msg = buildSiblingMessage(parent, r.kids[0]?.n ?? null, yearName, link);
      if (win) win.location.href = waLink(phone, msg);
      else window.open(waLink(phone, msg), "_blank", "noopener");
      if (!r.status || r.status === "todo") await setRowStatus(r, "contacted");
      logActivity("sibling_campaign", `אחים בדרך: נשלחה הודעה למשפחת ${r.lastName ?? ""}`, r.latestId);
    } catch (e) {
      win?.close();
      toast.error("לא הצלחנו להכין את הקישור: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusyKey(null);
    }
  };

  const copyLink = async (r: CampaignRow) => {
    try {
      const link = await familyRegisterLink(r.key);
      await navigator.clipboard.writeText(link);
      toast.success("הקישור האישי הועתק");
    } catch {
      toast.error("ההעתקה לא הצליחה");
    }
  };

  /** Round: the next family on the current list that we have not contacted yet. */
  const next = list.find((r) => (r.status ?? "todo") === "todo" && (r.fatherPhone || r.motherPhone));

  const exportXlsx = () =>
    downloadSheet(
      `אחים בדרך ${yearName}`,
      list.map((r) => ({
        משפחה: r.lastName,
        אב: r.fatherName,
        "טלפון אב": formatPhone(r.fatherPhone ?? ""),
        אם: r.motherName,
        "טלפון אם": formatPhone(r.motherPhone ?? ""),
        עיר: r.city,
        "ילדים אצלנו": r.kids.map((k) => k.n).join(", "),
        עדיפות: PRIORITY_LABEL[priorityOf(r)],
        סיבה: campaignReason(r),
        סטטוס: CAMPAIGN_STATUS_LABEL[r.status ?? "todo"],
      })),
    );

  if (isDemoMode()) return <p className="text-sm text-muted-foreground">"אחים בדרך" זמין במערכת האמיתית בלבד.</p>;

  return (
    <div className="animate-fade-in space-y-5 max-w-6xl" data-testid="siblings-campaign">
      <header className="flex flex-wrap items-center gap-3">
        <div className="size-11 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-soft">
          <Heart size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-2xl sm:text-3xl font-bold">אחים בדרך</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            משפחות שכבר היו אצלנו, ולפי הגילים כנראה יש להן ילד/ה שמגיע/ה עכשיו לגיל רישום{yearName ? ` · שנה״ל ${yearName}` : ""}
          </p>
        </div>
        {rows && (
          <Button variant="outline" size="sm" className="gap-1.5 bg-card" onClick={exportXlsx}>
            <Download size={15} /> אקסל
          </Button>
        )}
      </header>

      {error && <p className="text-sm text-destructive">לא הצלחנו לטעון: {error}</p>}
      {!rows && !error && (
        <div className="py-16 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="animate-spin" size={20} /> מחפשים משפחות…
        </div>
      )}

      {rows && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label="משפחות לפנייה" value={kpi.total} />
            <Kpi label="בעדיפות גבוהה" value={kpi.high} tone="text-rose-600" />
            <Kpi label="פנינו אליהן" value={kpi.contacted} tone="text-info" />
            <Kpi label="כבר נרשמו השנה" value={registered.length} tone="text-success" />
          </div>

          <div className="card-elev p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש משפחה, הורה, ילד או עיר" className="pr-9 h-9" />
            </div>
            <Select value={prio} onValueChange={(v) => setPrio(v as typeof prio)}>
              <SelectTrigger className="h-9 w-40" aria-label="עדיפות">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל העדיפויות</SelectItem>
                {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="h-9 w-40" aria-label="סטטוס">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל הסטטוסים</SelectItem>
                {(Object.keys(CAMPAIGN_STATUS_LABEL) as CampaignStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {CAMPAIGN_STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">{list.length} משפחות</span>
            {can.edit && next && (
              <Button
                size="sm"
                className="ms-auto gap-1.5 bg-[#25D366] hover:bg-[#1fb457] text-white"
                disabled={!!busyKey}
                onClick={() => sendWhatsApp(next, next.fatherPhone ? "father" : "mother")}
                data-testid="campaign-next"
              >
                <Send size={15} /> לבא בתור: משפחת {next.lastName}
              </Button>
            )}
          </div>

          {list.length === 0 ? (
            <div className="card-elev p-10 text-center text-sm text-muted-foreground">אין משפחות ברשימה הזו 🎉</div>
          ) : (
            <ul className="space-y-2.5">
              {list.slice(0, shown).map((r) => (
                <FamilyRow
                  key={r.key}
                  r={r}
                  yearNames={yearNames}
                  busy={busyKey === r.key}
                  canEdit={can.edit}
                  onStatus={(s) => setRowStatus(r, s)}
                  onWhatsApp={(who) => sendWhatsApp(r, who)}
                  onCopy={() => copyLink(r)}
                  onOpen={() => onOpenFamily(r.latestId)}
                  onAdd={
                    can.add && onAddSibling
                      ? () =>
                          onAddSibling({
                            lastName: r.lastName ?? "",
                            fatherName: r.fatherName ?? "",
                            motherName: r.motherName ?? "",
                            fatherPhone: r.fatherPhone ?? "",
                            motherPhone: r.motherPhone ?? "",
                            city: r.city ?? "",
                            familyGroup: r.key,
                            source: "sibling_invite",
                          })
                      : undefined
                  }
                />
              ))}
            </ul>
          )}
          {list.length > shown && (
            <Button variant="outline" className="w-full" onClick={() => setShown((n) => n + PAGE)}>
              הצג עוד ({list.length - shown})
            </Button>
          )}

          {registered.length > 0 && (
            <section className="card-elev">
              <button type="button" className="w-full flex items-center gap-2 p-4 text-right" onClick={() => setShowRegistered((x) => !x)}>
                <CheckCircle2 className="text-success" size={18} />
                <span className="font-semibold">אחים שכבר נרשמו השנה ({registered.length})</span>
                <ChevronDown size={18} className={cn("ms-auto transition-transform", showRegistered && "rotate-180")} />
              </button>
              {showRegistered && (
                <ul className="border-t divide-y">
                  {registered.map((r) => {
                    const now = r.kids.filter((k) => k.y === yearId);
                    return (
                      <li key={r.key}>
                        <button type="button" className="w-full text-right px-4 py-2 hover:bg-muted/40 text-sm" onClick={() => onOpenFamily(now[0]?.id ?? r.latestId)}>
                          <b>משפחת {r.lastName}</b> — {now.map((k) => k.n).join(", ")}
                          <span className="text-muted-foreground"> · אחים מהעבר: {r.kids.filter((k) => k.y !== yearId).map((k) => k.n).join(", ")}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

const Kpi = ({ label, value, tone }: { label: string; value: number; tone?: string }) => (
  <div className="card-elev p-4">
    <div className={cn("text-2xl font-display font-bold leading-none", tone)}>{value.toLocaleString("he-IL")}</div>
    <div className="text-sm text-muted-foreground mt-1">{label}</div>
  </div>
);

const FamilyRow = ({
  r,
  yearNames,
  busy,
  canEdit,
  onStatus,
  onWhatsApp,
  onCopy,
  onOpen,
  onAdd,
}: {
  r: CampaignRow;
  yearNames: Map<string, string>;
  busy: boolean;
  canEdit: boolean;
  onStatus: (s: CampaignStatus) => void;
  onWhatsApp: (who: "father" | "mother") => void;
  onCopy: () => void;
  onOpen: () => void;
  onAdd?: () => void;
}) => {
  const p = priorityOf(r);
  const st = r.status ?? "todo";
  return (
    <li className="card-elev p-4 space-y-2.5" data-testid="campaign-row">
      <div className="flex flex-wrap items-start gap-2">
        <button type="button" onClick={onOpen} className="text-right min-w-0 flex-1">
          <div className="font-semibold">
            משפחת {r.lastName}
            <span className="font-normal text-muted-foreground text-sm"> · {[r.fatherName, r.motherName].filter(Boolean).join(" ו")}</span>
          </div>
          <div className="text-xs text-muted-foreground">{[r.city, campaignReason(r)].filter(Boolean).join(" · ")}</div>
        </button>
        <span className={cn("text-xs font-semibold rounded-full px-2.5 py-1", PRIO_TONE[p])}>{PRIORITY_LABEL[p]}</span>
        {canEdit ? (
          <Select value={st} onValueChange={(v) => onStatus(v as CampaignStatus)}>
            <SelectTrigger className={cn("h-7 w-32 text-xs rounded-full border-0", CAMPAIGN_STATUS_TONE[st])} aria-label="סטטוס פנייה">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(CAMPAIGN_STATUS_LABEL) as CampaignStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {CAMPAIGN_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className={cn("text-xs rounded-full px-2.5 py-1", CAMPAIGN_STATUS_TONE[st])}>{CAMPAIGN_STATUS_LABEL[st]}</span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {r.kids.map((k) => (
          <span key={k.id} className="text-xs rounded-lg border bg-muted/30 px-2 py-0.5">
            {k.n} · {yearNames.get(k.y ?? "") ?? ""}
            {k.t ? ` · ${REGISTRATION_TRACK_LABELS[k.t] ?? k.t}` : ""}
            {k.o && OUTCOME_LABELS[k.o as Outcome] ? ` · ${OUTCOME_LABELS[k.o as Outcome]}` : ""}
          </span>
        ))}
        {r.knownYoung?.map((k, i) => (
          <span key={`y${i}`} className="text-xs rounded-lg border border-violet-300 bg-violet-50 dark:bg-violet-950/30 px-2 py-0.5">
            {k.n}
            {k.b ? ` (${new Date(k.b).getFullYear()})` : ""} · אח/ות קטן/ה
          </span>
        ))}
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center gap-1.5">
          {r.fatherPhone && (
            <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy} onClick={() => onWhatsApp("father")}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} className="text-[#25D366]" />} וואטסאפ לאבא
            </Button>
          )}
          {r.motherPhone && (
            <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy} onClick={() => onWhatsApp("mother")}>
              <MessageCircle size={14} className="text-[#25D366]" /> וואטסאפ לאמא
            </Button>
          )}
          {(r.fatherPhone || r.motherPhone) && (
            <Button size="sm" variant="ghost" className="h-8 gap-1.5" asChild>
              <a href={`tel:${r.fatherPhone || r.motherPhone}`}>
                <Phone size={14} /> <span dir="ltr">{formatPhone(r.fatherPhone || r.motherPhone || "")}</span>
              </a>
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-8 gap-1.5" onClick={onCopy} title="קישור הרשמה אישי — הפרטים של המשפחה כבר ממולאים">
            <Link2 size={14} /> קישור אישי
          </Button>
          {onAdd && (
            <Button size="sm" variant="ghost" className="h-8 gap-1.5 ms-auto" onClick={onAdd}>
              <UserPlus size={14} /> רישום אח/ות
            </Button>
          )}
        </div>
      )}
    </li>
  );
};
