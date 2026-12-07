import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search, School as SchoolIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { normalizeText } from "@/lib/validation";
import type { School } from "@/lib/api/extras";

/** Searchable list of the official schools database: by name, city or address; filtered to the chosen city first. */
export const SchoolPicker = ({
  schools,
  value,
  city,
  onPick,
  onClear,
}: {
  schools: School[];
  value: string;
  city: string;
  onPick: (s: School) => void;
  onClear: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [allCountry, setAllCountry] = useState(false);
  const cityNorm = normalizeText(city);
  const results = useMemo(() => {
    const nq = normalizeText(q);
    const words = nq.split(" ").filter(Boolean);
    const pool = city && !allCountry ? schools.filter((s) => normalizeText(s.city ?? "") === cityNorm) : schools;
    return pool
      .filter((s) => {
        if (!words.length) return true;
        const hay = normalizeText(`${s.name} ${s.city ?? ""} ${s.address ?? ""}`);
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 120);
  }, [schools, q, city, cityNorm, allCountry]);
  const inCity = city ? schools.filter((s) => normalizeText(s.city ?? "") === cityNorm).length : 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label="בית ספר קודם" className="flex-1 justify-between font-normal min-w-0">
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value || (city && !inCity ? "חיפוש בית ספר בכל הארץ" : "חיפוש בית ספר")}</span>
          <ChevronsUpDown size={14} className="opacity-50 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(420px,92vw)] p-0" align="start" dir="rtl">
        <div className="p-2 border-b space-y-1.5">
          <div className="relative">
            <Search size={15} className="absolute right-2.5 top-2.5 text-muted-foreground" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="שם בית הספר, עיר או כתובת" className="pr-8" aria-label="חיפוש בית ספר" />
          </div>
          {city && (
            <div className="flex gap-1 text-xs">
              <button type="button" className={cn("rounded-full px-2 py-0.5 border", !allCountry && "bg-primary text-primary-foreground border-primary")} onClick={() => setAllCountry(false)}>
                ב{city} ({inCity})
              </button>
              <button type="button" className={cn("rounded-full px-2 py-0.5 border", allCountry && "bg-primary text-primary-foreground border-primary")} onClick={() => setAllCountry(true)}>
                כל הארץ
              </button>
            </div>
          )}
        </div>
        <ul className="max-h-72 overflow-y-auto p-1" role="listbox">
          {value && (
            <li>
              <button type="button" className="w-full text-right text-xs text-muted-foreground px-2 py-1.5 hover:bg-muted rounded" onClick={() => (onClear(), setOpen(false))}>
                ניקוי הבחירה
              </button>
            </li>
          )}
          {results.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                role="option"
                aria-selected={s.name === value}
                onClick={() => {
                  onPick(s);
                  setOpen(false);
                  setQ("");
                }}
                className="w-full flex items-start gap-2 text-right px-2 py-1.5 rounded hover:bg-muted"
              >
                {s.name === value ? <Check size={15} className="mt-0.5 text-primary shrink-0" /> : <SchoolIcon size={15} className="mt-0.5 text-muted-foreground shrink-0" />}
                <span className="min-w-0">
                  <span className="block text-sm font-medium truncate">{s.name}</span>
                  <span className="block text-[11px] text-muted-foreground truncate">{[s.city, s.address, s.level].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
          {!results.length && <li className="text-sm text-muted-foreground text-center py-6">לא נמצא. אפשר להוסיף בית ספר בכפתור +</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
};
