/**
 * Multi-year reports. Every report is closed until clicked; the data (one slim row per student,
 * all years) is fetched the first time any report is opened, then filtered and counted in the browser.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import * as XLSX from "xlsx";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChevronDown,
  Download,
  Filter,
  Loader2,
  X,
  LineChart as LineIcon,
  Filter as FunnelIcon,
  DoorOpen as DoorIcon,
  MapPin as MapIcon,
  Table2 as TableIcon,
  Users as UsersIcon,
  TrendingUp as ForecastIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import { useSession } from "@/lib/session";
import { GRADE_HE } from "@/lib/slip";
import { OUTCOME_LABELS, REGISTRATION_TRACK_LABELS, REGISTRATION_TRACK_ORDER, STAGE_LABELS, TRACK_HEX, type Outcome, type Stage } from "@/types/crm";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/* ---------------- data ---------------- */

export interface Row {
  year: string | null;
  track: string | null;
  grade: number | null;
  stage: string;
  outcome: string | null;
  city: string | null;
  school: string | null;
  recruiter: string | null;
  gender: string | null;
  reg: string | null;
  start: string | null;
  end: string | null;
  archived: boolean;
  reason: string | null;
  family: string | null;
  kid: string;
}
type Tuple = [
  string | null,
  string | null,
  number | null,
  string,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  boolean,
  string | null,
  string | null,
  string,
];

let cache: Promise<Row[]> | null = null;
const loadRows = (): Promise<Row[]> => {
  if (isDemoMode()) return Promise.resolve([]);
  if (!cache) {
    cache = (async () => {
      const { data, error } = await supabase.rpc("stats_rows" as never);
      if (error) throw error;
      return ((data ?? []) as Tuple[]).map((t) => ({
        year: t[0],
        track: t[1],
        grade: t[2],
        stage: t[3],
        outcome: t[4],
        city: t[5],
        school: t[6],
        recruiter: t[7],
        gender: t[8],
        reg: t[9],
        start: t[10],
        end: t[11],
        archived: t[12],
        reason: t[13],
        family: t[14] ?? null,
        kid: t[15] ?? "",
      }));
    })();
    cache.catch(() => (cache = null));
    setTimeout(() => (cache = null), 5 * 60_000); // refresh after a few minutes
  }
  return cache;
};

const useRows = (enabled: boolean) => {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || rows) return;
    loadRows().then(setRows, (e) => setError(String(e?.message ?? e)));
  }, [enabled, rows]);
  return { rows, error };
};

/* ---------------- helpers ---------------- */

const ACCEPTED = new Set(["accepted", "studying", "left"]);
const isAccepted = (r: Row) => ACCEPTED.has(r.outcome ?? "") || (!r.outcome && r.stage === "complete");
const isStudying = (r: Row) => r.outcome === "studying" || r.outcome === "left";
const trackName = (t: string | null) => (t ? (REGISTRATION_TRACK_LABELS[t] ?? t) : "ללא מוסד");
const gradeName = (g: number | null) => (g ? `כיתה ${GRADE_HE[g] ?? g}` : "ללא כיתה");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const days = (a: string | null, b: string | null) => (a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000 : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const tooltipStyle = {
  direction: "rtl" as const,
  borderRadius: 12,
  fontSize: 12,
};

export const downloadSheet = (name: string, rows: Record<string, unknown>[]) => {
  if (!rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = Object.keys(rows[0]).map((k) => ({
    wch: Math.max(10, k.length + 4),
  }));
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 30));
  XLSX.writeFile(wb, `${name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
};

/* ---------------- layout pieces ---------------- */

/** A closed card: only the title shows until clicked. Content mounts on first open. */
export const ReportSection = ({
  icon: Icon,
  title,
  hint,
  children,
  testId,
  onOpen,
}: {
  icon: typeof Filter;
  title: string;
  hint: string;
  children: ReactNode | (() => ReactNode);
  testId?: string;
  onOpen?: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  return (
    <section className="card-elev overflow-hidden" data-testid={testId}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen((o) => !o);
          setSeen(true);
        }}
        className="w-full flex items-center gap-3 p-4 sm:p-5 text-right hover:bg-muted/40 transition-colors"
      >
        <span className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display font-bold text-base sm:text-lg">{title}</span>
          <span className="block text-xs sm:text-sm text-muted-foreground">{hint}</span>
        </span>
        <span className="text-xs text-muted-foreground hidden sm:inline">{open ? "סגירה" : "לחצו לפתיחה"}</span>
        <ChevronDown size={20} className={cn("shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {seen && <div className={cn("border-t p-4 sm:p-5 space-y-5", !open && "hidden")}>{typeof children === "function" ? children() : children}</div>}
    </section>
  );
};

const Box = ({ title, children, onExport, className }: { title: string; children: ReactNode; onExport?: () => void; className?: string }) => (
  <div className={cn("rounded-xl border bg-card/60 p-4", className)}>
    <div className="flex items-center gap-2 mb-3">
      <h4 className="font-semibold">{title}</h4>
      {onExport && (
        <Button size="sm" variant="ghost" className="ms-auto h-7 text-xs" onClick={onExport}>
          <Download size={13} /> אקסל
        </Button>
      )}
    </div>
    {children}
  </div>
);

const Loading = ({ error }: { error?: string | null }) =>
  error ? (
    <p className="text-sm text-destructive">לא הצלחנו לטעון את הנתונים: {error}</p>
  ) : (
    <div className="py-10 flex items-center justify-center gap-2 text-muted-foreground">
      <Loader2 className="animate-spin" size={20} /> טוען נתונים מכל השנים…
    </div>
  );

const Big = ({ label, value, sub, tone = "text-foreground" }: { label: string; value: string; sub?: string; tone?: string }) => (
  <div className="rounded-xl border bg-card p-3">
    <div className={cn("text-2xl font-display font-bold leading-none", tone)}>{value}</div>
    <div className="text-xs text-muted-foreground mt-1">{label}</div>
    {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
  </div>
);

const SimpleTable = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b bg-muted/40">
          {head.map((h, i) => (
            <th key={i} className="px-2 py-1.5 text-right font-semibold text-muted-foreground whitespace-nowrap">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b last:border-0">
            {r.map((c, j) => (
              <td key={j} className={cn("px-2 py-1.5 whitespace-nowrap", j > 0 && "tabular-nums")}>
                {typeof c === "number" ? c.toLocaleString("he-IL") : c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ChartBox = ({ children, height = 260 }: { children: ReactNode; height?: number }) => (
  <div dir="ltr">
    <ResponsiveContainer width="100%" height={height}>
      {children as React.ReactElement}
    </ResponsiveContainer>
  </div>
);

/* ---------------- filters (shared by all reports) ---------------- */

export interface Filters {
  from: string; // school-year id, "" = from the first
  to: string;
  tracks: string[];
  city: string;
  gender: "" | "m" | "f";
}
const EMPTY: Filters = { from: "", to: "", tracks: [], city: "", gender: "" };

const useYearsAsc = () => {
  const { years } = useSession();
  return useMemo(() => years.filter((y) => y.starts_on).sort((a, b) => (a.starts_on! < b.starts_on! ? -1 : 1)), [years]);
};

const FilterBar = ({ f, set, rows }: { f: Filters; set: (f: Filters) => void; rows: Row[] | null }) => {
  const years = useYearsAsc();
  const cities = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.city) m.set(r.city, (m.get(r.city) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 80);
  }, [rows]);
  const active = !!(f.from || f.to || f.tracks.length || f.city || f.gender);
  return (
    <div className="card-elev p-3 sm:p-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1.5 font-semibold">
        <Filter size={15} /> סינון לכל הדוחות:
      </span>
      <Select value={f.from || "all"} onValueChange={(v) => set({ ...f, from: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-auto min-w-32 bg-card" aria-label="משנה">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="all">מהשנה הראשונה</SelectItem>
          {years.map((y) => (
            <SelectItem key={y.id} value={y.id}>
              משנת {y.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={f.to || "all"} onValueChange={(v) => set({ ...f, to: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-auto min-w-32 bg-card" aria-label="עד שנה">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="all">עד השנה האחרונה</SelectItem>
          {years.map((y) => (
            <SelectItem key={y.id} value={y.id}>
              עד {y.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={f.gender || "all"} onValueChange={(v) => set({ ...f, gender: v === "all" ? "" : (v as "m" | "f") })}>
        <SelectTrigger className="h-9 w-auto min-w-28 bg-card" aria-label="בנים / בנות">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">בנים ובנות</SelectItem>
          <SelectItem value="m">בנים</SelectItem>
          <SelectItem value="f">בנות</SelectItem>
        </SelectContent>
      </Select>
      <Select value={f.city || "all"} onValueChange={(v) => set({ ...f, city: v === "all" ? "" : v })}>
        <SelectTrigger className="h-9 w-auto min-w-28 bg-card" aria-label="עיר">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="all">כל הערים</SelectItem>
          {cities.map(([c, n]) => (
            <SelectItem key={c} value={c}>
              {c} ({n})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex flex-wrap gap-1.5">
        {REGISTRATION_TRACK_ORDER.map((t) => {
          const on = f.tracks.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() =>
                set({
                  ...f,
                  tracks: on ? f.tracks.filter((x) => x !== t) : [...f.tracks, t],
                })
              }
              className={cn(
                "rounded-full border px-3 h-9 text-xs font-semibold transition-colors",
                on ? "text-white border-transparent" : "bg-card hover:bg-muted",
              )}
              style={on ? { background: TRACK_HEX[t] } : undefined}
            >
              {REGISTRATION_TRACK_LABELS[t]}
            </button>
          );
        })}
      </div>
      {active && (
        <Button size="sm" variant="ghost" onClick={() => set(EMPTY)}>
          <X size={14} /> ניקוי
        </Button>
      )}
    </div>
  );
};

const applyFilters = (rows: Row[], f: Filters, order: Map<string, number>) => {
  const from = f.from ? (order.get(f.from) ?? -Infinity) : -Infinity;
  const to = f.to ? (order.get(f.to) ?? Infinity) : Infinity;
  return rows.filter((r) => {
    if (f.from || f.to) {
      const o = r.year ? order.get(r.year) : undefined;
      if (o === undefined || o < from || o > to) return false;
    }
    if (f.tracks.length && !f.tracks.includes(r.track ?? "")) return false;
    if (f.city && r.city !== f.city) return false;
    if (f.gender && r.gender !== f.gender) return false;
    return true;
  });
};

/* ---------------- the reports ---------------- */

export const MultiYearReports = () => {
  const [anyOpen, setAnyOpen] = useState(false);
  const { rows, error } = useRows(anyOpen);
  const [f, setF] = useState<Filters>(EMPTY);
  const years = useYearsAsc();
  const order = useMemo(() => new Map(years.map((y, i) => [y.id, i])), [years]);
  const data = useMemo(() => (rows ? applyFilters(rows, f, order) : null), [rows, f, order]);
  const wrap = (render: (d: Row[]) => ReactNode) => () => (data ? render(data) : <Loading error={error} />);
  // the forecast needs every year (history), so it ignores the year range
  const allYears = useMemo(() => (rows ? applyFilters(rows, { ...f, from: "", to: "" }, order) : null), [rows, f, order]);
  const opened = () => setAnyOpen(true);

  if (isDemoMode()) return <p className="text-sm text-muted-foreground">הדוחות הרב-שנתיים זמינים במערכת האמיתית בלבד.</p>;

  return (
    <div className="space-y-3">
      {anyOpen && <FilterBar f={f} set={setF} rows={rows} />}
      <ReportSection
        icon={ForecastIcon}
        title="תחזית רישום לשנה הנוכחית"
        hint="כמה צפויים להירשם ולהתקבל עד סוף השנה — לפי הקצב של השנים הקודמות"
        testId="report-forecast"
        onOpen={opened}
      >
        {() => (allYears ? <ForecastReport rows={allYears} /> : <Loading error={error} />)}
      </ReportSection>
      <ReportSection
        icon={LineIcon}
        title="השוואה בין שנים"
        hint="כמה נרשמו, התקבלו ולמדו בכל שנה · השנה מול שנה שעברה באותו תאריך"
        testId="report-years"
        onOpen={opened}
      >
        {wrap((d) => (
          <YearsReport rows={d} />
        ))}
      </ReportSection>
      <ReportSection
        icon={FunnelIcon}
        title="המרה — איפה נושרים בדרך"
        hint="מפנייה ועד לימודים: כמה עברו כל שלב ואיפה הכי הרבה נעצרים"
        testId="report-funnel"
        onOpen={opened}
      >
        {wrap((d) => (
          <FunnelReport rows={d} />
        ))}
      </ReportSection>
      <ReportSection icon={DoorIcon} title="עזיבות ונשירה" hint="כמה עזבו בכל שנה ובכל מוסד, ומה הסיבות" testId="report-dropout" onOpen={opened}>
        {wrap((d) => (
          <DropoutReport rows={d} />
        ))}
      </ReportSection>
      <ReportSection icon={MapIcon} title="מאיפה מגיעים התלמידים" hint="ערים לאורך השנים, בתי ספר קודמים ופעילים" testId="report-sources" onOpen={opened}>
        {wrap((d) => (
          <SourcesReport rows={d} />
        ))}
      </ReportSection>
      <ReportSection
        icon={UsersIcon}
        title="משפחות ואחים"
        hint="כמה משפחות ותיקות, האם אחים מצליחים יותר, ואחים קטנים שיגיעו לגיל"
        testId="report-families"
        onOpen={opened}
      >
        {wrap((d) => (
          <FamiliesReport rows={d} />
        ))}
      </ReportSection>
      <ReportSection icon={TableIcon} title="מחולל דוחות" hint="בוחרים שורות ועמודות — מקבלים טבלה, ומורידים לאקסל" testId="report-builder" onOpen={opened}>
        {wrap((d) => (
          <BuilderReport rows={d} />
        ))}
      </ReportSection>
    </div>
  );
};

/* A. Multi-year */
const YearsReport = ({ rows }: { rows: Row[] }) => {
  const years = useYearsAsc();
  const cur = years.find((y) => y.is_current);
  const shift = cur?.starts_on ? Date.now() - new Date(cur.starts_on).getTime() : 0;
  const per = useMemo(
    () =>
      years
        .map((y) => {
          const rs = rows.filter((r) => r.year === y.id);
          const cutoff = new Date(new Date(y.starts_on!).getTime() + shift).toISOString().slice(0, 10);
          const byTrack: Record<string, number> = {};
          for (const r of rs) byTrack[trackName(r.track)] = (byTrack[trackName(r.track)] ?? 0) + 1;
          return {
            name: y.name,
            id: y.id,
            נרשמו: rs.length,
            התקבלו: rs.filter(isAccepted).length,
            למדו: rs.filter(isStudying).length,
            sameDate: rs.filter((r) => r.reg && r.reg <= cutoff).length,
            ...byTrack,
          };
        })
        .filter((x) => x.נרשמו > 0),
    [rows, years, shift],
  );
  const trackKeys = useMemo(() => [...new Set(rows.map((r) => trackName(r.track)))], [rows]);
  const last = per[per.length - 1];
  const prev = per[per.length - 2];
  const hexFor = (name: string) => TRACK_HEX[Object.keys(REGISTRATION_TRACK_LABELS).find((k) => REGISTRATION_TRACK_LABELS[k] === name) ?? ""] ?? "#94a3b8";
  return (
    <>
      {last && prev && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Big label={`נרשמו עד היום — ${last.name}`} value={last.sameDate.toLocaleString("he-IL")} />
          <Big label={`באותו תאריך — ${prev.name}`} value={prev.sameDate.toLocaleString("he-IL")} />
          <Big
            label="שינוי מול שנה שעברה"
            value={`${last.sameDate >= prev.sameDate ? "↑" : "↓"} ${Math.abs(pct(last.sameDate - prev.sameDate, prev.sameDate))}%`}
            tone={last.sameDate >= prev.sameDate ? "text-success" : "text-destructive"}
          />
          <Big label={`סה״כ התקבלו ב${prev.name}`} value={prev.התקבלו.toLocaleString("he-IL")} sub={`מתוך ${prev.נרשמו.toLocaleString("he-IL")} שנרשמו`} />
        </div>
      )}
      <Box
        title="נרשמו · התקבלו · למדו — לפי שנה"
        onExport={() =>
          downloadSheet(
            "השוואה-בין-שנים",
            per.map((p) => ({
              שנה: p.name,
              נרשמו: p.נרשמו,
              התקבלו: p.התקבלו,
              למדו: p.למדו,
              "נרשמו עד אותו תאריך": p.sameDate,
            })),
          )
        }
      >
        <ChartBox>
          <LineChart data={per}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" reversed tick={{ fontSize: 11 }} />
            <YAxis orientation="right" allowDecimals={false} width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Line isAnimationActive={false} type="monotone" dataKey="נרשמו" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="התקבלו" stroke="#22a06b" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="למדו" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
          </LineChart>
        </ChartBox>
      </Box>
      <Box
        title="לפי מוסד — בכל שנה"
        onExport={() =>
          downloadSheet(
            "לפי-מוסד-ושנה",
            per.map((p) => ({
              שנה: p.name,
              ...Object.fromEntries(trackKeys.map((k) => [k, (p as Record<string, unknown>)[k] ?? 0])),
            })),
          )
        }
      >
        <ChartBox height={280}>
          <BarChart data={per}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" reversed tick={{ fontSize: 11 }} />
            <YAxis orientation="right" allowDecimals={false} width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            {trackKeys.map((k) => (
              <Bar isAnimationActive={false} key={k} dataKey={k} stackId="t" fill={hexFor(k)} />
            ))}
          </BarChart>
        </ChartBox>
      </Box>
      <SimpleTable
        head={["שנה", "נרשמו", "התקבלו", "% קבלה", "למדו", "עד אותו תאריך"]}
        rows={[...per].reverse().map((p) => [p.name, p.נרשמו, p.התקבלו, `${pct(p.התקבלו, p.נרשמו)}%`, p.למדו, p.sameDate])}
      />
      <p className="text-xs text-muted-foreground">
        "עד אותו תאריך" = כמה נרשמו עד אותו מרחק מתחילת השנה כמו היום. תלמידים מהמערכת הישנה בלי תאריך רישום לא נספרים בעמודה הזו.
      </p>
    </>
  );
};

/* B. Conversion */
const FunnelReport = ({ rows }: { rows: Row[] }) => {
  const steps = useMemo(() => {
    const reached = (r: Row, i: number) => {
      const st = r.stage as Stage;
      const after = !!r.outcome || st === "complete";
      if (i === 0) return true;
      if (i === 1) return after || st === "meeting" || st === "documents";
      if (i === 2) return after || st === "documents";
      if (i === 3) return after;
      if (i === 4) return isAccepted(r);
      return isStudying(r);
    };
    const names = ["פנייה / נרשם", "פגישה", "מסמכים", "סיום רישום", "התקבל", "למד בפועל"];
    return names.map((name, i) => ({
      name,
      value: rows.filter((r) => reached(r, i)).length,
    }));
  }, [rows]);
  const drops = steps.slice(1).map((s, i) => ({
    from: steps[i].name,
    to: s.name,
    lost: steps[i].value - s.value,
    pct: 100 - pct(s.value, steps[i].value),
  }));
  const worst = [...drops].sort((a, b) => b.lost - a.lost)[0];
  const toStart = median(rows.map((r) => days(r.reg, r.start)).filter((d): d is number => d !== null && d >= 0 && d < 730));
  const rejected = rows.filter((r) => r.outcome === "rejected" || r.outcome === "not_suitable").length;
  const max = Math.max(1, steps[0].value);
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Big label="אחוז המרה כולל (פנייה → למד)" value={`${pct(steps[5].value, steps[0].value)}%`} tone="text-primary" />
        <Big label="אחוז קבלה" value={`${pct(steps[4].value, steps[0].value)}%`} tone="text-success" />
        <Big label="נדחו / לא מתאים" value={rejected.toLocaleString("he-IL")} />
        <Big label="זמן אופייני מרישום לתחילת לימודים" value={toStart !== null ? `${Math.round(toStart)} ימים` : "—"} sub="חציון, למי שיש תאריכים" />
      </div>
      <Box
        title="המשפך"
        onExport={() =>
          downloadSheet(
            "משפך-המרה",
            steps.map((s, i) => ({
              שלב: s.name,
              מספר: s.value,
              "% מההתחלה": pct(s.value, steps[0].value),
              "נשרו מהשלב הקודם": i ? steps[i - 1].value - s.value : "",
            })),
          )
        }
      >
        <ul className="space-y-2">
          {steps.map((s, i) => (
            <li key={s.name} className="flex items-center gap-3">
              <span className="w-28 text-sm font-medium shrink-0">{s.name}</span>
              <div className="flex-1 h-8 bg-muted/60 rounded-lg overflow-hidden">
                <div
                  className="h-full rounded-lg flex items-center px-2 text-xs font-bold text-white"
                  style={{
                    width: `${Math.max(4, (s.value / max) * 100)}%`,
                    background: ["#3b8beb", "#8b5cf6", "#f5a524", "#14b8a6", "#22a06b", "#16a34a"][i],
                  }}
                >
                  {s.value.toLocaleString("he-IL")}
                </div>
              </div>
              <span className="w-12 text-left text-xs text-muted-foreground shrink-0">{pct(s.value, steps[0].value)}%</span>
            </li>
          ))}
        </ul>
      </Box>
      {worst && worst.lost > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 p-3 text-sm">
          הכי הרבה נעצרים בין <b>{worst.from}</b> ל<b>{worst.to}</b>: {worst.lost.toLocaleString("he-IL")} ({worst.pct}%). כאן כדאי לשים את המאמץ.
        </div>
      )}
    </>
  );
};

/* C. Dropout */
const DropoutReport = ({ rows }: { rows: Row[] }) => {
  const years = useYearsAsc();
  const per = years
    .map((y) => {
      const rs = rows.filter((r) => r.year === y.id);
      const studied = rs.filter(isStudying).length;
      const left = rs.filter((r) => r.outcome === "left").length;
      return {
        name: y.name,
        עזבו: left,
        למדו: studied,
        pct: pct(left, studied),
      };
    })
    .filter((x) => x.למדו > 0);
  const byTrack = REGISTRATION_TRACK_ORDER.map((t) => {
    const rs = rows.filter((r) => r.track === t);
    const studied = rs.filter(isStudying).length;
    const left = rs.filter((r) => r.outcome === "left").length;
    return [trackName(t), studied, left, `${pct(left, studied)}%`] as (string | number)[];
  }).filter((r) => (r[1] as number) > 0);
  const leftRows = rows.filter((r) => r.outcome === "left");
  const reasons = new Map<string, number>();
  for (const r of leftRows) if (r.reason) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + 1);
  const topReasons = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const stayed = median(leftRows.map((r) => days(r.start, r.end)).filter((d): d is number => d !== null && d >= 0));
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Big label="עזבו (בכל השנים שנבחרו)" value={leftRows.length.toLocaleString("he-IL")} tone="text-destructive" />
        <Big label="אחוז עזיבה מתוך הלומדים" value={`${pct(leftRows.length, rows.filter(isStudying).length)}%`} />
        <Big label="זמן אופייני עד העזיבה" value={stayed !== null ? `${Math.round(stayed / 30)} חודשים` : "—"} sub="חציון, למי שיש תאריך התחלה וסיום" />
      </div>
      <Box
        title="עזיבות לפי שנה"
        onExport={() =>
          downloadSheet(
            "עזיבות-לפי-שנה",
            per.map((p) => ({
              שנה: p.name,
              למדו: p.למדו,
              עזבו: p.עזבו,
              "% עזיבה": p.pct,
            })),
          )
        }
      >
        <ChartBox height={240}>
          <BarChart data={per}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" reversed tick={{ fontSize: 11 }} />
            <YAxis orientation="right" allowDecimals={false} width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Bar isAnimationActive={false} dataKey="למדו" fill="#22a06b" radius={[4, 4, 0, 0]} />
            <Bar isAnimationActive={false} dataKey="עזבו" fill="#ef4444" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartBox>
      </Box>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Box title="לפי מוסד">
          <SimpleTable head={["מוסד", "למדו", "עזבו", "% עזיבה"]} rows={byTrack} />
        </Box>
        <Box title="סיבות עזיבה">
          {topReasons.length ? (
            <SimpleTable head={["סיבה", "מספר"]} rows={topReasons} />
          ) : (
            <p className="text-sm text-muted-foreground">
              עדיין לא תועדו סיבות עזיבה. כשמסמנים תלמיד כ"עזב", כדאי למלא את שדה "סיבת היסוס / עזיבה" — ואז יופיע כאן פילוח.
            </p>
          )}
        </Box>
      </div>
    </>
  );
};

/* D. Sources */
const SourcesReport = ({ rows }: { rows: Row[] }) => {
  const years = useYearsAsc();
  const recent = years.filter((y) => rows.some((r) => r.year === y.id)).slice(-5);
  const [recruiterNames, setRecruiterNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    supabase
      .from("recruiters")
      .select("id, name")
      .then(({ data }) => setRecruiterNames(new Map((data ?? []).map((r: { id: string; name: string }) => [r.id, r.name]))));
  }, []);
  const top = (key: "city" | "school" | "recruiter", n = 15) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = r[key];
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  };
  const cities = top("city");
  const cityRows = cities.map(([c, n]) => [c, ...recent.map((y) => rows.filter((r) => r.year === y.id && r.city === c).length), n]);
  const schools = top("school");
  const recruiters = top("recruiter");
  return (
    <>
      <Box
        title="ערים מובילות — לאורך השנים"
        onExport={() =>
          downloadSheet(
            "ערים-לפי-שנים",
            cityRows.map((r) => Object.fromEntries([["עיר", r[0]], ...recent.map((y, i) => [y.name, r[i + 1]]), ['סה"כ', r[r.length - 1]]])),
          )
        }
      >
        <SimpleTable head={["עיר", ...recent.map((y) => y.name), 'סה"כ']} rows={cityRows} />
      </Box>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Box
          title="בתי ספר קודמים (מאיפה הגיעו)"
          onExport={() =>
            downloadSheet(
              "בתי-ספר-קודמים",
              schools.map(([s, n]) => ({ "בית ספר": s, תלמידים: n })),
            )
          }
        >
          {schools.length ? <SimpleTable head={["בית ספר", "תלמידים"]} rows={schools} /> : <p className="text-sm text-muted-foreground">אין נתונים.</p>}
        </Box>
        <Box title="פעילים / מגייסים">
          {recruiters.length ? (
            <SimpleTable
              head={["פעיל", "תלמידים", "התקבלו"]}
              rows={recruiters.map(([id, n]) => [recruiterNames.get(id) ?? "פעיל לא מזוהה", n, rows.filter((r) => r.recruiter === id && isAccepted(r)).length])}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              עדיין לא שויכו פעילים לתלמידים. ברגע שמשייכים פעיל בכרטיס התלמיד — יופיע כאן מי הביא כמה, וכמה מהם התקבלו.
            </p>
          )}
        </Box>
      </div>
    </>
  );
};

/* E. Report builder (pivot) */
const DIMS: Record<
  string,
  {
    label: string;
    get: (r: Row, yearName: (id: string | null) => string) => string;
  }
> = {
  year: { label: "שנה", get: (r, yn) => yn(r.year) },
  track: { label: "מוסד", get: (r) => trackName(r.track) },
  grade: { label: "כיתה", get: (r) => gradeName(r.grade) },
  stage: {
    label: "סטטוס",
    get: (r) => STAGE_LABELS[r.stage as Stage] ?? r.stage,
  },
  outcome: {
    label: "החלטה",
    get: (r) => (r.outcome ? (OUTCOME_LABELS[r.outcome as Outcome] ?? r.outcome) : "בתהליך"),
  },
  city: { label: "עיר", get: (r) => r.city ?? "לא צוין" },
  gender: {
    label: "בן / בת",
    get: (r) => (r.gender === "f" ? "בת" : r.gender === "m" ? "בן" : "לא צוין"),
  },
  school: { label: "בית ספר קודם", get: (r) => r.school ?? "לא צוין" },
};

const BuilderReport = ({ rows }: { rows: Row[] }) => {
  const { years } = useSession();
  const yearsAsc = useYearsAsc();
  const yearName = (id: string | null) => years.find((y) => y.id === id)?.name ?? "ללא שנה";
  const [rowDim, setRowDim] = useState("year");
  const [colDim, setColDim] = useState("track");
  const table = useMemo(() => {
    const cells = new Map<string, Map<string, number>>();
    const cols = new Map<string, number>();
    for (const r of rows) {
      const a = DIMS[rowDim].get(r, yearName);
      const b = colDim === "none" ? 'סה"כ' : DIMS[colDim].get(r, yearName);
      if (!cells.has(a)) cells.set(a, new Map());
      cells.get(a)!.set(b, (cells.get(a)!.get(b) ?? 0) + 1);
      cols.set(b, (cols.get(b) ?? 0) + 1);
    }
    const colKeys = [...cols.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 12)
      .map(([k]) => k);
    const yearIdx = new Map(yearsAsc.map((y, i) => [y.name, i]));
    let rowKeys = [...cells.keys()];
    if (rowDim === "year") rowKeys.sort((x, y) => (yearIdx.get(y) ?? -1) - (yearIdx.get(x) ?? -1));
    else rowKeys.sort((x, y) => [...cells.get(y)!.values()].reduce((s, n) => s + n, 0) - [...cells.get(x)!.values()].reduce((s, n) => s + n, 0));
    rowKeys = rowKeys.slice(0, 60);
    const body = rowKeys.map((k) => {
      const m = cells.get(k)!;
      const total = [...m.values()].reduce((s, n) => s + n, 0);
      return [k, ...(colDim === "none" ? [] : colKeys.map((c) => m.get(c) ?? 0)), total];
    });
    return {
      head: [DIMS[rowDim].label, ...(colDim === "none" ? [] : colKeys), 'סה"כ'],
      body,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rowDim, colDim, years]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>שורות:</span>
        <Select value={rowDim} onValueChange={setRowDim}>
          <SelectTrigger className="h-9 w-36 bg-card" aria-label="שורות">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(DIMS).map(([k, d]) => (
              <SelectItem key={k} value={k}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>עמודות:</span>
        <Select value={colDim} onValueChange={setColDim}>
          <SelectTrigger className="h-9 w-36 bg-card" aria-label="עמודות">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">בלי (רק סה״כ)</SelectItem>
            {Object.entries(DIMS)
              .filter(([k]) => k !== rowDim)
              .map(([k, d]) => (
                <SelectItem key={k} value={k}>
                  {d.label}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          className="ms-auto"
          onClick={() =>
            downloadSheet(
              `דוח-${DIMS[rowDim].label}`,
              table.body.map((r) => Object.fromEntries(table.head.map((h, i) => [h, r[i]]))),
            )
          }
        >
          <Download size={14} /> הורדה לאקסל
        </Button>
      </div>
      <SimpleTable head={table.head} rows={table.body} />
      <p className="text-xs text-muted-foreground">
        הסינון שלמעלה (שנים, מוסדות, עיר, בנים/בנות) חל גם על הטבלה הזו. כולל {rows.length.toLocaleString("he-IL")} תלמידים.
      </p>
    </>
  );
};

/* F. Families & siblings */
const GEM: [number, string][] = [
  [400, "ת"],
  [300, "ש"],
  [200, "ר"],
  [100, "ק"],
  [90, "צ"],
  [80, "פ"],
  [70, "ע"],
  [60, "ס"],
  [50, "נ"],
  [40, "מ"],
  [30, "ל"],
  [20, "כ"],
  [10, "י"],
  [9, "ט"],
  [8, "ח"],
  [7, "ז"],
  [6, "ו"],
  [5, "ה"],
  [4, "ד"],
  [3, "ג"],
  [2, "ב"],
  [1, "א"],
];
/** School year that starts in September of `y` → its Hebrew name, e.g. 2026 → תשפ״ז. */
export const hebrewSchoolYear = (y: number): string => {
  let n = (y + 3761) % 1000;
  let out = "";
  for (const [v, l] of GEM) {
    if (n === 15 || n === 16) {
      out += n === 15 ? "טו" : "טז";
      n = 0;
      break;
    }
    while (n >= v) {
      out += l;
      n -= v;
    }
  }
  return out.length > 1 ? `${out.slice(0, -1)}״${out.slice(-1)}` : `${out}׳`;
};

const FamiliesReport = ({ rows }: { rows: Row[] }) => {
  const yearsAsc = useYearsAsc();
  const order = useMemo(() => new Map(yearsAsc.map((y, i) => [y.id, i])), [yearsAsc]);
  const cur = yearsAsc.find((y) => y.is_current);
  const startYear = cur?.starts_on ? new Date(cur.starts_on).getFullYear() : new Date().getFullYear();

  const calc = useMemo(() => {
    // children per family (distinct kids, across the filtered rows)
    const kids = new Map<string, Set<string>>();
    for (const r of rows) if (r.family) (kids.get(r.family) ?? kids.set(r.family, new Set()).get(r.family)!).add(r.kid);
    const big = [...kids.entries()].filter(([, k]) => k.size >= 2);
    const bigSet = new Set(big.map(([g]) => g));
    const withSib = rows.filter((r) => r.family && bigSet.has(r.family));
    const without = rows.filter((r) => !r.family || !bigSet.has(r.family));
    const rate = (rs: Row[]) => ({
      n: rs.length,
      accepted: pct(rs.filter(isAccepted).length, rs.length),
      studying: pct(rs.filter(isStudying).length, rs.length),
      left: pct(rs.filter((r) => r.outcome === "left").length, rs.filter(isStudying).length),
    });
    // per year: how many registrants already had an older brother/sister with us in an earlier year
    const firstYear = new Map<string, Map<string, number>>(); // family → kid → first year index
    for (const r of rows) {
      if (!r.family || !r.year || !order.has(r.year)) continue;
      const m = firstYear.get(r.family) ?? firstYear.set(r.family, new Map()).get(r.family)!;
      const o = order.get(r.year)!;
      if (!m.has(r.kid) || m.get(r.kid)! > o) m.set(r.kid, o);
    }
    const perYear = yearsAsc
      .map((y, i) => {
        const rs = rows.filter((r) => r.year === y.id);
        const via = rs.filter((r) => {
          const m = r.family ? firstYear.get(r.family) : undefined;
          return !!m && [...m.entries()].some(([k, o]) => k !== r.kid && o < i);
        }).length;
        return { name: y.name, נרשמו: rs.length, "דרך אח/ות": via, pct: pct(via, rs.length) };
      })
      .filter((x) => x.נרשמו > 0);
    const sizes = new Map<number, number>();
    for (const [, k] of big) sizes.set(k.size, (sizes.get(k.size) ?? 0) + 1);
    const top = [...big]
      .sort((a, b) => b[1].size - a[1].size)
      .slice(0, 15)
      .map(([g, k]) => ({ g, n: k.size }));
    return { big, withSib, without, sib: rate(withSib), solo: rate(without), perYear, sizes: [...sizes.entries()].sort((a, b) => a[0] - b[0]), top };
  }, [rows, order, yearsAsc]);

  // names for the biggest families
  const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const groups = calc.top.map((t) => t.g);
    if (!groups.length) return;
    supabase
      .from("students")
      .select("first_name, last_name, birth_date, fg:details->>familyGroup")
      .in("details->>familyGroup", groups)
      .then(({ data }) => {
        const m = new Map<string, { last: string; first: Set<string> }>();
        for (const r of (data ?? []) as { first_name: string; last_name: string; fg: string }[]) {
          const e = m.get(r.fg) ?? m.set(r.fg, { last: r.last_name, first: new Set() }).get(r.fg)!;
          e.first.add(r.first_name);
        }
        setNames(new Map([...m.entries()].map(([g, e]) => [g, `${e.last}: ${[...e.first].join(", ")}`])));
      });
  }, [calc.top]);

  // younger siblings read from ID appendixes — when they reach registration age
  const [little, setLittle] = useState<{ date_of_birth: string | null; gender: string | null }[] | null>(null);
  useEffect(() => {
    supabase
      .from("potentials")
      .select("date_of_birth, gender")
      .not("family_group", "is", null)
      .eq("converted", false)
      .then(({ data }) => setLittle((data as typeof little) ?? []));
  }, []);
  const upcoming = useMemo(() => {
    const m = new Map<number, { boys: number; girls: number }>();
    for (const k of little ?? []) {
      if (!k.date_of_birth) continue;
      const by = new Date(k.date_of_birth).getFullYear();
      const firstGrade = k.gender === "f" ? 7 : 6; // boys start at ו׳ (מתיבתא), girls at ז׳ (אפיקי אור)
      const y = Math.max(startYear + 1, by + 5 + firstGrade);
      const e = m.get(y) ?? m.set(y, { boys: 0, girls: 0 }).get(y)!;
      if (k.gender === "f") e.girls++;
      else e.boys++;
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [little, startYear]);

  const totalKids = calc.withSib.length ? new Set(calc.withSib.map((r) => r.kid)).size : 0;
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Big label="משפחות עם 2 ילדים ומעלה אצלנו" value={calc.big.length.toLocaleString("he-IL")} tone="text-primary" />
        <Big label="ילדים מהמשפחות האלה" value={totalKids.toLocaleString("he-IL")} sub={`${pct(calc.withSib.length, rows.length)}% מהרשומות`} />
        <Big
          label="אחוז קבלה — עם אח / בלי"
          value={`${calc.sib.accepted}% / ${calc.solo.accepted}%`}
          tone={calc.sib.accepted >= calc.solo.accepted ? "text-success" : "text-destructive"}
        />
        <Big
          label="אחוז עזיבה — עם אח / בלי"
          value={`${calc.sib.left}% / ${calc.solo.left}%`}
          tone={calc.sib.left <= calc.solo.left ? "text-success" : "text-destructive"}
          sub="מתוך מי שלמד"
        />
      </div>
      <Box
        title="נרשמים שכבר היה להם אח/ות אצלנו — לפי שנה"
        onExport={() =>
          downloadSheet(
            "נרשמים-דרך-אחים",
            calc.perYear.map((p) => ({ שנה: p.name, נרשמו: p.נרשמו, "דרך אח/ות": p["דרך אח/ות"], "%": p.pct })),
          )
        }
      >
        <ChartBox height={240}>
          <BarChart data={calc.perYear}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" reversed tick={{ fontSize: 11 }} />
            <YAxis orientation="right" allowDecimals={false} width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Bar isAnimationActive={false} dataKey="נרשמו" fill="#93c5fd" radius={[4, 4, 0, 0]} />
            <Bar isAnimationActive={false} dataKey="דרך אח/ות" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartBox>
      </Box>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Box title="עם אח אצלנו מול בלי">
          <SimpleTable
            head={["", "רשומות", "% קבלה", "% למדו", "% עזיבה"]}
            rows={[
              ["עם אח/ות אצלנו", calc.sib.n, `${calc.sib.accepted}%`, `${calc.sib.studying}%`, `${calc.sib.left}%`],
              ["בלי", calc.solo.n, `${calc.solo.accepted}%`, `${calc.solo.studying}%`, `${calc.solo.left}%`],
            ]}
          />
          <div className="mt-3 text-xs text-muted-foreground">גודל המשפחות: {calc.sizes.map(([k, n]) => `${n} משפחות עם ${k} ילדים`).join(" · ")}</div>
        </Box>
        <Box
          title="אחים קטנים שיגיעו לגיל רישום"
          onExport={
            upcoming.length
              ? () =>
                  downloadSheet(
                    "אחים-קטנים-לפי-שנה",
                    upcoming.map(([y, c]) => ({ "שנה״ל": hebrewSchoolYear(y), בנים: c.boys, בנות: c.girls })),
                  )
              : undefined
          }
        >
          {little === null ? (
            <Loading />
          ) : upcoming.length ? (
            <SimpleTable head={["שנה״ל", "בנים", "בנות"]} rows={upcoming.map(([y, c]) => [`${hebrewSchoolYear(y)} (${y})`, c.boys, c.girls])} />
          ) : (
            <p className="text-sm text-muted-foreground">
              עדיין אין. בכל סריקת ספח, האחים הקטנים נשמרים אוטומטית — ואז יופיע כאן כמה ילדים מגיעים לגיל רישום בכל שנה.
            </p>
          )}
        </Box>
      </div>
      <Box
        title="המשפחות עם הכי הרבה ילדים אצלנו"
        onExport={() =>
          downloadSheet(
            "משפחות-גדולות",
            calc.top.map((t) => ({ משפחה: names.get(t.g) ?? "", ילדים: t.n })),
          )
        }
      >
        <SimpleTable head={["משפחה", "ילדים"]} rows={calc.top.map((t) => [names.get(t.g) ?? "…", t.n])} />
      </Box>
    </>
  );
};

/* G. Forecast — where this registration year is heading, from the pace of past years */
const CLOSED_NO = new Set(["rejected", "not_suitable"]);
const DAY = 86_400_000;
const MONTHS_BEFORE = 9;
const MONTHS_AFTER = 12;


export const ForecastReport = ({ rows }: { rows: Row[] }) => {
  const years = useYearsAsc();
  const cur = years.find((y) => y.is_current);
  const calc = useMemo(() => {
    if (!cur?.starts_on) return null;
    const start = (id: string) => new Date(years.find((y) => y.id === id)!.starts_on!).getTime();
    const offsetToday = (Date.now() - start(cur.id)) / DAY;
    const byYear = new Map<string, Row[]>();
    for (const r0 of rows) {
      if (!r0.year) continue;
      const r = r0.track ? r0 : { ...r0, track: null };
      byYear.set(r.year!, [...(byYear.get(r.year!) ?? []), r]);
    }

    // last 6 full years with registration dates
    const ci = years.findIndex((y) => y.id === cur.id);
    const hist = years
      .slice(Math.max(0, ci - 6), ci)
      .map((y) => {
        const rs = byYear.get(y.id) ?? [];
        const dated = rs.filter((r) => r.reg).map((r) => (new Date(r.reg!).getTime() - start(y.id)) / DAY);
        return { y, rs, dated };
      })
      .filter((h) => h.dated.length >= 30 && h.dated.length >= h.rs.length * 0.8);
    if (!hist.length) return null;

    const share = (h: (typeof hist)[number], d: number) => h.dated.filter((x) => x <= d).length / h.dated.length;
    const paces = hist.map((h) => Math.min(1, Math.max(0.15, share(h, offsetToday)))).sort((a, b) => a - b);
    const mid = paces[Math.floor(paces.length / 2)];
    const now = byYear.get(cur.id) ?? [];
    const total = { mid: now.length / mid, low: now.length / paces[paces.length - 1], high: now.length / paces[0] };

    // acceptance rate of new registrants, per institution, in those years
    const histRows = hist.flatMap((h) => h.rs);
    const accRate = (track: string | null) => {
      const rs = track === null ? histRows : histRows.filter((r) => r.track === track);
      return rs.length >= 20 ? rs.filter(isAccepted).length / rs.length : histRows.filter(isAccepted).length / Math.max(1, histRows.length);
    };
    const prev = hist[hist.length - 1];
    const tracks = [...new Set([...now.map((r) => r.track), ...prev.rs.map((r) => r.track)])];
    const accAll = accRate(null);
    const perTrack = tracks
      .map((t) => {
        const rs = now.filter((r) => r.track === t);
        const expTotal = rs.length / mid;
        const expNew = Math.max(0, expTotal - rs.length);
        const acceptedNow = rs.filter(isAccepted).length;
        const closed = rs.filter((r) => !isAccepted(r) && (CLOSED_NO.has(r.outcome ?? "") || r.archived)).length;
        // the undecided (now + still to come) are accepted at the rate of past years
        const expAccepted = acceptedNow + Math.max(0, expTotal - acceptedNow - closed) * accRate(t);
        const p = prev.rs.filter((r) => r.track === t);
        return { t, now: rs.length, expTotal, acceptedNow, expAccepted, prevTotal: p.length, prevAccepted: p.filter(isAccepted).length };
      })
      .filter((x) => x.now || x.prevTotal)
      .sort((a, b) => b.expTotal - a.expTotal);
    const expAccepted = perTrack.reduce((s, x) => s + x.expAccepted, 0);

    // cumulative registrations by month from the start of the school year
    const months = Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, i) => i - MONTHS_BEFORE);
    const nowDated = now.filter((r) => r.reg).map((r) => (new Date(r.reg!).getTime() - start(cur.id)) / DAY);
    const prevDated = prev.dated;
    const chart = months.map((m) => {
      const d = (m + 1) * 30.44;
      const avgShare = hist.reduce((s, h) => s + share(h, d), 0) / hist.length;
      const label = new Date(start(cur.id) + m * 30.44 * DAY).toLocaleDateString("he-IL", { month: "short", year: "2-digit" });
      return {
        label,
        השנה: d - 30.44 <= offsetToday ? nowDated.filter((x) => x <= Math.min(d, offsetToday)).length : null,
        [`${prev.y.name}`]: prevDated.filter((x) => x <= d).length,
        צפי: Math.round(avgShare * total.mid),
      };
    });

    return { offsetToday, mid, paces, hist, now, total, perTrack, expAccepted, prev, chart, acceptedNow: now.filter(isAccepted).length, accAll };
  }, [rows, years, cur]);

  if (!cur) return <p className="text-sm text-muted-foreground">לא הוגדרה שנה נוכחית.</p>;
  if (!calc) return <p className="text-sm text-muted-foreground">אין מספיק נתונים משנים קודמות (עם תאריכי רישום) כדי לחזות.</p>;
  const r = (x: number) => Math.round(x).toLocaleString("he-IL");
  const done = calc.mid >= 0.97;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="forecast-kpis">
        <Big label={`נרשמו עד היום — ${cur.name}`} value={r(calc.now.length)} sub={`בדרך כלל עד היום נרשמים ${Math.round(calc.mid * 100)}% מהשנה`} />
        <Big
          label="צפי נרשמים לסוף השנה"
          value={r(calc.total.mid)}
          sub={done ? "הרישום כמעט הסתיים" : `טווח סביר: ${r(calc.total.low)}–${r(calc.total.high)}`}
          tone="text-primary"
        />
        <Big label="צפי שיתקבלו" value={r(calc.expAccepted)} sub={`עד היום: ${r(calc.acceptedNow)}`} tone="text-success" />
        <Big
          label={`בשנה שעברה (${calc.prev.y.name})`}
          value={r(calc.prev.rs.length)}
          sub={`${r(calc.prev.rs.filter(isAccepted).length)} התקבלו`}
        />
      </div>

      <Box title="קצב הרישום — השנה מול שנה שעברה והצפי">
        <ChartBox height={280}>
          <LineChart data={calc.chart}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" reversed tick={{ fontSize: 10 }} interval={1} />
            <YAxis orientation="right" allowDecimals={false} width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Line isAnimationActive={false} type="monotone" dataKey="השנה" stroke="#3b82f6" strokeWidth={3} dot={false} connectNulls={false} />
            <Line isAnimationActive={false} type="monotone" dataKey={calc.prev.y.name} stroke="#94a3b8" strokeWidth={2} dot={false} />
            <Line isAnimationActive={false} type="monotone" dataKey="צפי" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="6 4" dot={false} />
          </LineChart>
        </ChartBox>
      </Box>

      <Box
        title="צפי לפי מוסד"
        onExport={() =>
          downloadSheet(
            `תחזית ${cur.name}`,
            calc.perTrack.map((x) => ({
              מוסד: trackName(x.t),
              "נרשמו עד היום": x.now,
              "צפי נרשמים": Math.round(x.expTotal),
              "התקבלו עד היום": x.acceptedNow,
              "צפי שיתקבלו": Math.round(x.expAccepted),
              [`נרשמו ב${calc.prev.y.name}`]: x.prevTotal,
              [`התקבלו ב${calc.prev.y.name}`]: x.prevAccepted,
            })),
          )
        }
      >
        <SimpleTable
          head={["מוסד", "נרשמו עד היום", "צפי נרשמים", "התקבלו עד היום", "צפי שיתקבלו", `נרשמו ב${calc.prev.y.name}`, `התקבלו ב${calc.prev.y.name}`]}
          rows={calc.perTrack.map((x) => [trackName(x.t), x.now, Math.round(x.expTotal), x.acceptedNow, Math.round(x.expAccepted), x.prevTotal, x.prevAccepted])}
        />
      </Box>
      <p className="text-xs text-muted-foreground">
        איך מחושב: לפי {calc.hist.length} השנים האחרונות — איזה חלק מהנרשמים בדרך כלל כבר נרשם עד היום (בין {Math.round(calc.paces[0] * 100)}% ל-
        {Math.round(calc.paces[calc.paces.length - 1] * 100)}%), ומזה הטווח. הצפי לקבלה: מי שכבר התקבל נספר, וכל השאר (שבתהליך ושעוד יירשמו) לפי אחוז הקבלה של כל מוסד
        בשנים האלו (בממוצע {Math.round(calc.accAll * 100)}%). זו הערכה — היא מתעדכנת כל יום.
      </p>
    </>
  );
};
