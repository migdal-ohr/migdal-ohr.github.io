import { useEffect, useMemo, useState } from "react";
import { useCrm } from "@/store/crmStore";
import { Family, GRADE_LABEL, getMissingDocuments, isClosedOutcome } from "@/types/crm";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WhatsAppActionButton } from "./WhatsAppActionButton";
import { buildMeetingReminderMessage, buildRemindDocsMessage, buildRsvpUrl, buildFollowUpMessage } from "@/lib/whatsapp";
import { addDays, isSameDay, startOfDay } from "@/lib/dates";
import { CalendarCheck, BellRing, FileWarning, HeartHandshake, ListTodo, CalendarX, Send } from "lucide-react";

export type Priority = 1 | 2 | 3 | 4 | 5;

interface Task {
  id: string;
  familyId: string;
  priority: Priority;
  title: string;
  subtitle?: string;
  messageBuilder?: (name: string) => string;
}

const DISMISS_KEY = () => `today-tasks-dismissed:${new Date().toDateString()}`;
const PER_GROUP = 6;

const PRIO_META: Record<Priority, { label: string; short: string; icon: typeof CalendarCheck; ring: string; badge: string }> = {
  1: { short: "ביקשו מועד חדש", label: "ביקשו מועד חדש — לחזור אליהם", icon: CalendarX, ring: "border-destructive/40 bg-destructive/5", badge: "bg-destructive text-destructive-foreground" },
  2: { short: "פגישות היום", label: "פגישות היום", icon: CalendarCheck, ring: "border-primary/40 bg-primary-soft/40", badge: "bg-primary text-primary-foreground" },
  3: { short: "לוודא הגעה מחר", label: "לוודא הגעה למחר", icon: BellRing, ring: "border-info/40 bg-info-soft/40", badge: "bg-info text-white" },
  4: { short: "מסמכים חסרים", label: "מסמכים חסרים לפני הפגישה", icon: FileWarning, ring: "border-warning/40 bg-warning-soft/40", badge: "bg-warning text-warning-foreground" },
  5: { short: "לשכנוע", label: "זמן לשכנוע", icon: HeartHandshake, ring: "border-rose-300/50 bg-rose-50 dark:bg-rose-950/20", badge: "bg-rose-500 text-white" },
};

interface Props {
  onOpenFamily: (id: string) => void;
  /** open a specific tab (e.g. from the "asked for a new date" alert) */
  focus?: Priority | null;
  /** changes on every request, so the same tab can be asked for again */
  focusKey?: number;
  onRound?: { tomorrow?: () => void; docs?: () => void };
}

export const TodayTasks = ({ onOpenFamily, focus, focusKey, onRound }: Props) => {
  const [tab, setTab] = useState<Priority>(1);
  useEffect(() => {
    if (focus) setTab(focus);
  }, [focus, focusKey]);
  const { families, appointments } = useCrm();
  const [dismissed, setDismissed] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY());
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  useEffect(() => {
    try {
      localStorage.setItem(DISMISS_KEY(), JSON.stringify(dismissed));
    } catch {
      /* ignore */
    }
  }, [dismissed]);

  const familyById = useMemo(() => {
    const m = new Map<string, Family>();
    families.forEach((f) => m.set(f.id, f));
    return m;
  }, [families]);

  const tasks = useMemo<Task[]>(() => {
    const today = startOfDay(new Date());
    const tomorrow = addDays(today, 1);
    const list: Task[] = [];
    const time = (iso: string) => new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });

    for (const f of families) {
      if (f.rsvpStatus === "reschedule_requested" && !isClosedOutcome(f)) {
        list.push({
          id: `p1-${f.id}-${f.updatedAt ?? ""}`,
          familyId: f.id,
          priority: 1,
          title: f.studentName,
          subtitle: `${GRADE_LABEL[f.grade]} · ${f.parentNames}`,
        });
      }
    }

    for (const a of appointments) {
      const d = new Date(a.date);
      const f = familyById.get(a.familyId);
      if (!f || isClosedOutcome(f)) continue;
      const rsvp = buildRsvpUrl(f.rsvpToken);
      if (isSameDay(d, today)) {
        list.push({
          id: `p2-${a.id}`,
          familyId: f.id,
          priority: 2,
          title: `${f.studentName} · ${time(a.date)}`,
          subtitle: `${GRADE_LABEL[f.grade]} · ${f.parentNames}`,
          messageBuilder: (name) => buildMeetingReminderMessage(name, a.date, rsvp),
        });
      } else if (isSameDay(d, tomorrow) && (f.rsvpStatus ?? "pending") === "pending") {
        list.push({
          id: `p3-${a.id}`,
          familyId: f.id,
          priority: 3,
          title: `${f.studentName} — מחר בשעה ${time(a.date)}`,
          subtitle: "טרם אישרו הגעה",
          messageBuilder: (name) => buildMeetingReminderMessage(name, a.date, rsvp),
        });
      }
      if (d >= tomorrow && d < addDays(today, 8) && f.stage !== "complete" && f.stage !== "persuasion") {
        const missing = getMissingDocuments(f).map((m) => m.label);
        if (missing.length > 0) {
          list.push({
            id: `p4-${f.id}`,
            familyId: f.id,
            priority: 4,
            title: `${f.studentName} — ${missing.length} מסמכים חסרים`,
            subtitle: missing.slice(0, 3).join(" · ") + (missing.length > 3 ? "…" : ""),
            messageBuilder: (name) => buildRemindDocsMessage(name, missing),
          });
        }
      }
    }

    const load = list.length;
    const slots = load < 8 ? 3 : load < 15 ? 2 : 1;
    const weekMs = 7 * 86400000;
    families
      .filter((f) => f.stage === "persuasion" && !isClosedOutcome(f))
      .filter((f) => Date.now() - +new Date(f.updatedAt ?? f.createdAt) > weekMs)
      .sort((a, b) => +new Date(a.updatedAt ?? a.createdAt) - +new Date(b.updatedAt ?? b.createdAt))
      .slice(0, slots)
      .forEach((f) =>
        list.push({
          id: `p5-${f.id}`,
          familyId: f.id,
          priority: 5,
          title: f.studentName,
          subtitle: f.hesitationReason || "לא צוינה סיבת היסוס — כדאי לברר",
          messageBuilder: (name) => buildFollowUpMessage(name, f.studentName),
        }),
      );

    return list;
  }, [appointments, families, familyById]);

  const visible = tasks.filter((t) => !dismissed[t.id]);
  const byPriority = useMemo(() => {
    const g: Record<Priority, Task[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const t of visible) g[t.priority].push(t);
    return g;
  }, [visible]);
  const doneCount = tasks.length - visible.length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 100;

  const tabs = ([1, 3, 4, 5] as Priority[]).filter((p) => byPriority[p].length > 0);
  const active: Priority = tabs.includes(tab) ? tab : tabs[0] ?? 1;
  const group = byPriority[active] ?? [];
  const shown = expanded[active] ? group : group.slice(0, PER_GROUP);
  const round = active === 3 ? onRound?.tomorrow : active === 4 ? onRound?.docs : undefined;

  return (
    <section className="card-elev p-5 h-full" aria-label="משימות">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-display text-lg font-bold flex items-center gap-2">
          <ListTodo size={18} className="text-primary" /> המשימות להיום
        </h3>
        <span className="text-xs text-muted-foreground">
          {doneCount}/{tasks.length} בוצעו
        </span>
      </div>
      {tabs.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">🎉 אין משימות פתוחות — עבודה מצוינת!</div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 mb-3" role="tablist">
            {tabs.map((p) => {
              const meta = PRIO_META[p];
              const Icon = meta.icon;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={p === active}
                  onClick={() => setTab(p)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors",
                    p === active ? meta.badge + " border-transparent" : "bg-card hover:bg-muted text-foreground/80",
                  )}
                >
                  <Icon size={13} /> {meta.short} <span className="opacity-80">({byPriority[p].length})</span>
                </button>
              );
            })}
          </div>
          {round && group.length > 0 && (
            <Button size="sm" variant="outline" className="mb-2 h-8" onClick={round}>
              <Send size={14} className="text-[#25D366]" /> {active === 3 ? "סבב תזכורות לכולם בוואטסאפ" : "סבב תזכורת מסמכים בוואטסאפ"}
            </Button>
          )}
          <ul className="divide-y">
            {shown.map((t) => {
              const f = familyById.get(t.familyId);
              return (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <Checkbox checked={false} onCheckedChange={() => setDismissed((d) => ({ ...d, [t.id]: true }))} aria-label="סמן כבוצע" />
                  <button type="button" onClick={() => onOpenFamily(t.familyId)} className="flex-1 min-w-0 text-right">
                    <div className="font-medium text-sm truncate">{t.title}</div>
                    {t.subtitle && <div className="text-xs text-muted-foreground truncate">{t.subtitle}</div>}
                  </button>
                  {f && t.messageBuilder && (
                    <WhatsAppActionButton
                      fatherPhone={f.fatherPhone}
                      motherPhone={f.motherPhone}
                      message={(parent) => t.messageBuilder!((parent === "father" ? f.fatherName : f.motherName) || f.parentNames || "הורים יקרים")}
                      variant="card"
                    />
                  )}
                </li>
              );
            })}
          </ul>
          {group.length > PER_GROUP && (
            <Button variant="link" size="sm" className="px-0" onClick={() => setExpanded((e) => ({ ...e, [active]: !e[active] }))}>
              {expanded[active] ? "הצג פחות" : `הצג את כל ${group.length}`}
            </Button>
          )}
        </>
      )}
    </section>
  );
};
