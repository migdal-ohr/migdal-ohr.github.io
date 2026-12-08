import { useEffect, useState } from "react";
import { TrendingDown, TrendingUp, Minus, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";
import { isDemoMode } from "@/lib/api";
import { cn } from "@/lib/utils";

type Cmp = { now: number; prev: number; prevName: string };

/** How many students were registered so far this year vs. last year on the same date. */
export const useYearOverYear = (): Cmp | null => {
  const { years, scopeKey } = useSession();
  const [cmp, setCmp] = useState<Cmp | null>(null);
  useEffect(() => {
    if (isDemoMode()) return;
    const cur = years.find((y) => y.is_current);
    const prev = cur?.starts_on
      ? years.filter((y) => y.starts_on && y.starts_on < cur.starts_on!).sort((a, b) => (b.starts_on! > a.starts_on! ? 1 : -1))[0]
      : undefined;
    if (!cur?.starts_on || !prev?.starts_on) return;
    const shift = Date.now() - new Date(cur.starts_on).getTime();
    const cutoff = new Date(new Date(prev.starts_on).getTime() + shift).toISOString();
    let alive = true;
    const count = (yearId: string, until: string) =>
      supabase.from("students").select("id", { count: "exact", head: true }).eq("school_year_id", yearId).lte("created_at", until);
    Promise.all([count(cur.id, new Date().toISOString()), count(prev.id, cutoff)]).then(([a, b]) => {
      if (alive && a.count !== null && b.count !== null) setCmp({ now: a.count, prev: b.count, prevName: prev.name });
    });
    return () => {
      alive = false;
    };
  }, [years, scopeKey]);
  return cmp;
};

export const Delta = ({ now, prev, className }: { now: number; prev: number; className?: string }) => {
  if (!prev) return null;
  const pct = Math.round(((now - prev) / prev) * 100);
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
        pct > 0 ? "bg-success-soft text-success" : pct < 0 ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon size={13} />
      {pct > 0 ? "+" : ""}
      {pct}%
    </span>
  );
};

export const YearOverYearBar = ({ onClick }: { onClick?: () => void }) => {
  const cmp = useYearOverYear();
  const { selectedYear } = useSession();
  if (!cmp || (selectedYear && !selectedYear.is_current)) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm text-right hover:bg-muted/40 transition-colors"
    >
      <span>
        נרשמו השנה עד היום: <b className="text-base">{cmp.now.toLocaleString("he-IL")}</b>
      </span>
      <span className="text-muted-foreground">
        בשנה״ל {cmp.prevName} באותו תאריך: <b className="text-foreground">{cmp.prev.toLocaleString("he-IL")}</b>
      </span>
      <Delta now={cmp.now} prev={cmp.prev} />
      {onClick && (
        <span className="ms-auto text-xs text-primary flex items-center gap-1">
          לסטטיסטיקות <ArrowLeft size={13} />
        </span>
      )}
    </button>
  );
};
