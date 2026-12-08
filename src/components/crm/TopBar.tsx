import { useTheme } from "next-themes";
import { CalendarRange, Moon, Sun, History, Undo2 } from "lucide-react";
import { useSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Big, always-visible school-year switch (the whole app shows one year at a time). */
export const YearPicker = ({ compact = false }: { compact?: boolean }) => {
  const { years, yearId, setYearId, selectedYear, can } = useSession();
  if (can.principalOnly || years.length < 2) return null;
  const old = selectedYear && !selectedYear.is_current;
  return (
    <Select value={yearId ?? undefined} onValueChange={setYearId}>
      <SelectTrigger
        aria-label="שנת רישום"
        className={cn(
          "font-bold gap-2 shadow-sm",
          compact ? "h-9 w-auto px-2.5 text-sm" : "h-10 w-auto min-w-44 text-base",
          old ? "border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100" : "bg-card",
        )}
      >
        <CalendarRange size={compact ? 16 : 18} className={old ? "text-amber-600" : "text-primary"} />
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        {years.map((y) => (
          <SelectItem key={y.id} value={y.id}>
            {compact ? "" : "שנה״ל "}
            {y.name}
            {y.is_current && !compact ? " · נוכחית" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

/** Shown on every screen while looking at a past year, so nobody edits the wrong year by mistake. */
export const OldYearBanner = ({ className }: { className?: string }) => {
  const { years, selectedYear, setYearId, can } = useSession();
  if (can.principalOnly || !selectedYear || selectedYear.is_current) return null;
  const current = years.find((y) => y.is_current);
  return (
    <div
      role="status"
      className={cn(
        className,
        "flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100",
      )}
    >
      <History size={18} className="shrink-0" />
      <span>
        שימו לב: אתם צופים ב<b>שנה״ל {selectedYear.name}</b> — זו לא השנה הנוכחית.
      </span>
      {current && (
        <Button size="sm" variant="outline" className="ms-auto h-8 border-amber-400 bg-white/70 dark:bg-transparent" onClick={() => setYearId(current.id)}>
          <Undo2 size={14} /> חזרה ל{current.name}
        </Button>
      )}
    </div>
  );
};

export const ThemeToggle = ({ className }: { className?: string }) => {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "מצב בהיר" : "מצב כהה"}
      title={dark ? "מצב בהיר" : "מצב כהה"}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </Button>
  );
};
