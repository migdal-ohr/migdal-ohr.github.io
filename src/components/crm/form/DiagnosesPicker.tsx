import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Common diagnosis types — a student can have several. */
export const DIAGNOSIS_TYPES = ["פסיכודידקטי", "פסיכודיאגנוסטי", "פסיכיאטרי", "פסיכולוגי", "נוירולוגי", "קשב וריכוז", "מוקסו", "דידקטי", "רגשי"];

const split = (v: string) =>
  v
    .split(/[,،·]/)
    .map((x) => x.trim())
    .filter((x) => x && x !== "אין");

/** Several diagnoses as tappable chips (+ "אין" + free text); stored as "פסיכודידקטי, פסיכיאטרי". */
export const DiagnosesPicker = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const none = value.trim() === "אין";
  const items = split(value);
  const extra = items.filter((x) => !DIAGNOSIS_TYPES.includes(x));
  const [other, setOther] = useState(extra.join(", "));
  const emit = (known: string[], rest: string) => onChange([...known, ...split(rest)].join(", "));
  const toggle = (t: string) => {
    const known = items.filter((x) => DIAGNOSIS_TYPES.includes(x));
    emit(known.includes(t) ? known.filter((x) => x !== t) : [...known, t], other);
  };
  return (
    <div className="space-y-2" data-testid="diagnoses-picker">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setOther("");
            onChange(none ? "" : "אין");
          }}
          className={cn("text-xs rounded-full border px-2.5 py-1", none ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}
          aria-pressed={none}
        >
          אין
        </button>
        {DIAGNOSIS_TYPES.map((t) => {
          const on = items.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() => toggle(t)}
              className={cn("text-xs rounded-full border px-2.5 py-1", on ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}
              aria-pressed={on}
            >
              {t}
            </button>
          );
        })}
      </div>
      <Input
        value={other}
        onChange={(e) => {
          setOther(e.target.value);
          emit(
            items.filter((x) => DIAGNOSIS_TYPES.includes(x)),
            e.target.value,
          );
        }}
        placeholder="אבחון אחר / פרטים (מכון, תאריך)"
        aria-label="אבחון אחר"
      />
    </div>
  );
};
