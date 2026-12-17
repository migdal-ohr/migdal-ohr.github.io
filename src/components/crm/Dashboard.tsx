import { openQuickInquiry } from "@/components/crm/QuickInquiry";
import { useMemo, useState } from "react";
import { useCan } from "@/lib/session";
import { Calendar, Users, AlertTriangle, Clock, UserPlus, CalendarX, CheckCircle2, ArrowLeft, ScanLine, PhoneIncoming, Link2 } from "lucide-react";
import { SlipScanDialog } from "./scan/SlipScanDialog";
import { YearOverYearBar } from "./stats/YearOverYear";
import { useCrm } from "@/store/crmStore";
import { GRADE_LABEL, STATION_ORDER, RegistrationTrack, REGISTRATION_TRACK_LABELS, REGISTRATION_TRACK_ORDER, getMissingDocuments, isClosedOutcome, filledForm } from "@/types/crm";
import { presetStudentsList } from "./StudentsTable";
import { Button } from "@/components/ui/button";
import { hebrewDate, isSameDay } from "@/lib/dates";
import { matchesTrack } from "./SearchBar";
import { RecentActivity } from "./RecentActivity";
import { TodayTasks, type Priority } from "./TodayTasks";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { View } from "./Sidebar";
import { WhatsAppQueue } from "./WhatsAppQueue";
import { RiskPanel } from "./RiskPanel";
import { addDays, startOfDay } from "@/lib/dates";

interface Props {
  onOpenFamily: (id: string) => void;
  onAddStudent: () => void;
  onNavigate?: (v: View) => void;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "בוקר טוב";
  if (h < 17) return "צהריים טובים";
  if (h < 21) return "ערב טוב";
  return "לילה טוב";
};

export const Dashboard = ({ onOpenFamily, onAddStudent, onNavigate }: Props) => {
  const { families, appointments, getFamily } = useCrm();
  const can = useCan();
  const [trackFilter, setTrackFilter] = useState<RegistrationTrack | "all">("all");
  const [focusReq, setFocusReq] = useState<{ p: Priority; n: number } | null>(null);
  // open a tab of today's tasks and bring it into view (works on repeated clicks too)
  const setFocus = (p: Priority) => {
    setFocusReq((r) => ({ p, n: (r?.n ?? 0) + 1 }));
    setTimeout(() => document.getElementById("today-tasks")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const [queue, setQueue] = useState<null | "tomorrow" | "docs">(null);
  const [scanOpen, setScanOpen] = useState(false);

  const filteredFamilies = useMemo(() => families.filter((f) => matchesTrack(f, trackFilter)), [families, trackFilter]);
  const filteredIds = useMemo(() => new Set(filteredFamilies.map((f) => f.id)), [filteredFamilies]);

  const today = new Date();
  const todayAppts = useMemo(
    () => appointments.filter((a) => isSameDay(new Date(a.date), today) && filteredIds.has(a.familyId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appointments, filteredIds, today.toDateString()],
  );

  const inPipeline = filteredFamilies.filter((f) => f.stage !== "complete" && f.stage !== "persuasion" && !isClosedOutcome(f)).length;
  const complete = filteredFamilies.filter((f) => f.stage === "complete").length;
  // filled the parents' form through the link and nobody has moved them on yet
  const newFromLink = filteredFamilies.filter((f) => filledForm(f) && f.stage === "leads" && !isClosedOutcome(f)).length;
  const missingDocs = useMemo(
    () =>
      filteredFamilies
        .filter((f) => f.stage !== "complete" && f.stage !== "persuasion" && f.stage !== "leads" && !isClosedOutcome(f))
        .map((f) => ({ f, missing: getMissingDocuments(f).length }))
        .filter((x) => x.missing > 0)
        .sort((a, b) => b.missing - a.missing),
    [filteredFamilies],
  );
  // a student who was turned down / left needs no new date
  const reschedule = filteredFamilies.filter((f) => f.rsvpStatus === "reschedule_requested" && !isClosedOutcome(f));
  const tomorrowFamilies = useMemo(() => {
    const t = addDays(startOfDay(new Date()), 1);
    return appointments
      .filter((a) => isSameDay(new Date(a.date), t))
      .map((a) => getFamily(a.familyId))
      .filter((f): f is NonNullable<typeof f> => !!f && !f.isArchived);
  }, [appointments, getFamily]);

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("he-IL", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="space-y-5 animate-fade-in max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold">{greeting()}, צוות הרישום 👋</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            {today.toLocaleDateString("he-IL", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}{" "}
            · {hebrewDate(today)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <TrackSelect value={trackFilter} onChange={setTrackFilter} />
          {can.edit && (
            <Button variant="outline" onClick={() => setScanOpen(true)} className="gap-2 bg-card" title="מעלים ספח תעודת זהות — ונוצר כרטיס לכל ילד">
              <ScanLine size={17} /> סריקת ספח
            </Button>
          )}
          {can.add && (
            <Button variant="outline" onClick={openQuickInquiry} className="gap-2 bg-card" data-testid="dashboard-new-inquiry">
              <PhoneIncoming size={17} /> מתעניין חדש
            </Button>
          )}
          {can.edit && (
            <Button onClick={onAddStudent} className="shadow-soft gap-2">
              <UserPlus size={17} /> הוסף תלמיד חדש
            </Button>
          )}
        </div>
      </header>

      <WhatsAppQueue
        open={queue !== null}
        onClose={() => setQueue(null)}
        title={queue === "docs" ? "מסמכים חסרים" : "פגישות מחר"}
        defaultTemplate={queue === "docs" ? "docs" : "meeting"}
        families={queue === "docs" ? missingDocs.map((x) => x.f) : tomorrowFamilies}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard icon={Calendar} label="פגישות היום" value={todayAppts.length} tone="info" onClick={() => onNavigate?.("calendar")} />
        <StatCard icon={Users} label="בתהליך רישום" value={inPipeline} tone="primary" onClick={() => onNavigate?.("kanban")} />
        <StatCard icon={AlertTriangle} label="חסרים מסמכים" value={missingDocs.length} tone="warning" onClick={() => setFocus(4)} />
        <StatCard icon={CheckCircle2} label="השלימו רישום" value={complete} tone="success" onClick={() => onNavigate?.("stats")} />
        <StatCard
          icon={Link2}
          label="חדשים מהקישור"
          value={newFromLink}
          tone="accent"
          className="col-span-2 md:col-span-1"
          testId="tile-new-from-link"
          title="תלמידים שההורים רשמו בעצמם דרך קישור ההרשמה, ועוד לא הועברו לשלב הבא"
          onClick={() => {
            presetStudentsList({ stage: "leads", origin: "form", sortKey: "created", sortDir: "desc" });
            onNavigate?.("students");
          }}
        />
      </div>

      <YearOverYearBar onClick={() => onNavigate?.("stats")} />

      {can.edit && <SlipScanDialog open={scanOpen} onOpenChange={setScanOpen} onOpenFamily={onOpenFamily} />}

      {reschedule.length > 0 && (
        <button
          type="button"
          onClick={() => (reschedule.length === 1 ? onOpenFamily(reschedule[0].id) : setFocus(1))}
          data-testid="reschedule-banner"
          className="w-full flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 text-right"
        >
          <CalendarX size={17} />
          <b>{reschedule.length} משפחות ביקשו מועד חדש</b>
          <span className="text-destructive/80">— לחזור אליהן</span>
          <ArrowLeft size={15} className="ms-auto" />
        </button>
      )}

      <RiskPanel onOpenFamily={onOpenFamily} ids={trackFilter === "all" ? undefined : filteredIds} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        <div className="lg:col-span-3 scroll-mt-20" id="today-tasks">
          <TodayTasks
            onOpenFamily={onOpenFamily}
            focus={focusReq?.p ?? null}
            focusKey={focusReq?.n}
            onRound={
              can.edit
                ? {
                    tomorrow: () => setQueue("tomorrow"),
                    docs: () => setQueue("docs"),
                  }
                : undefined
            }
          />
        </div>
        <section className="card-elev p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Calendar size={18} className="text-primary" /> פגישות היום
            </h3>
            <span className="text-xs text-muted-foreground">{todayAppts.length}</span>
          </div>
          {todayAppts.length === 0 ? (
            <EmptyState text="אין פגישות מתוכננות להיום" />
          ) : (
            <ul className="divide-y max-h-[520px] overflow-y-auto scrollbar-thin">
              {todayAppts.map((a) => {
                const f = getFamily(a.familyId);
                if (!f || f.isArchived) return null;
                const stationsDone = STATION_ORDER.filter((k) => f.stations?.[k]).length;
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => onOpenFamily(f.id)}
                      className="w-full flex items-center gap-3 py-2 text-right hover:bg-muted/50 rounded-lg px-1"
                    >
                      <span className="text-xs font-bold tabular-nums rounded-md bg-primary/10 text-primary px-1.5 py-1 shrink-0">{fmtTime(a.date)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-sm truncate">
                          {f.studentName}
                          {f.rsvpStatus === "confirmed" && <CheckCircle2 size={13} className="inline ms-1 text-success" aria-label="אישר הגעה" />}
                        </span>
                        <span className="block text-xs text-muted-foreground truncate">
                          {GRADE_LABEL[f.grade]} · {f.parentNames}
                        </span>
                      </span>
                      <span className="text-[11px] text-muted-foreground shrink-0" title="תחנות יום רישום">
                        {stationsDone}/{STATION_ORDER.length}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <details className="card-elev p-5 group">
        <summary className="cursor-pointer font-display font-bold flex items-center gap-2 list-none">
          <Clock size={17} className="text-primary" /> פעולות אחרונות
          <span className="text-xs font-normal text-muted-foreground ms-auto group-open:hidden">לחצו להצגה</span>
        </summary>
        <div className="mt-3">
          <RecentActivity />
        </div>
      </details>
    </div>
  );
};

const TrackSelect = ({ value, onChange }: { value: RegistrationTrack | "all"; onChange: (v: RegistrationTrack | "all") => void }) => (
  <Select value={value} onValueChange={(v) => onChange(v as RegistrationTrack | "all")}>
    <SelectTrigger className="h-10 w-40 bg-card" aria-label="סינון לפי מוסד">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">כל המוסדות</SelectItem>
      {REGISTRATION_TRACK_ORDER.map((t) => (
        <SelectItem key={t} value={t}>
          {REGISTRATION_TRACK_LABELS[t]}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

const StatCard = ({
  icon: Icon,
  label,
  value,
  tone,
  onClick,
  className = "",
  testId,
  title,
}: {
  icon: typeof Calendar;
  label: string;
  value: number;
  tone: "info" | "primary" | "warning" | "success" | "accent";
  onClick?: () => void;
  className?: string;
  testId?: string;
  title?: string;
}) => {
  const tones: Record<string, string> = {
    info: "bg-info-soft text-info",
    primary: "bg-primary-soft text-primary",
    warning: "bg-warning-soft text-warning",
    success: "bg-success-soft text-success",
    accent: "bg-accent text-accent-foreground",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      title={title}
      className={`card-elev p-4 flex items-center gap-3 text-right hover:-translate-y-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}
    >
      <div className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}>
        <Icon size={26} />
      </div>
      <div>
        <div className="text-2xl font-display font-bold leading-none">{value.toLocaleString("he-IL")}</div>
        <div className="text-sm text-muted-foreground mt-1">{label}</div>
      </div>
    </button>
  );
};

const EmptyState = ({ text }: { text: string }) => <div className="py-10 text-center text-sm text-muted-foreground">{text}</div>;
