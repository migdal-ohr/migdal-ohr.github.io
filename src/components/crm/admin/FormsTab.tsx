import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useSession } from "@/lib/session";
import { useCrm } from "@/store/crmStore";
import { FORMS, DEFAULT_TEXTS, GROUP_ORDER } from "@/forms/registry";
import { FORM_GROUP_LABELS, type FormCtx } from "@/forms/types";
import { buildCtx } from "@/forms/context";
import { documentHtml } from "@/forms/engine";
import { savePrintFormsSettings, usePrintFormsSettings } from "@/forms/settings";
import type { Family } from "@/types/crm";

const SAMPLE: Family = {
  id: "sample",
  studentName: "ישראל ישראלי",
  firstName: "ישראל",
  lastName: "ישראלי",
  studentId: "000000018",
  grade: 7,
  registrationTrack: "metivta",
  parentNames: "",
  phone: "",
  stage: "inquiry",
  documents: {},
  stations: { forms: false, exam: false, social: false, principal: false, tour: false },
  fatherName: "אברהם ישראלי",
  motherName: "שרה ישראלי",
  city: "מגדל העמק",
  createdAt: new Date().toISOString(),
} as unknown as Family;

/** ניהול מערכת ← טפסים: change letter texts, hide forms that are not in use. */
export const FormsTab = () => {
  const { selectedYear, profile } = useSession();
  const { families, appointments } = useCrm();
  const { settings, loaded, reload } = usePrintFormsSettings(true);
  const editable = FORMS.filter((f) => f.texts?.length);
  const [formId, setFormId] = useState(editable[0]?.id ?? "");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [disabled, setDisabled] = useState<string[]>([]);
  const [registrar, setRegistrar] = useState("");
  const [busy, setBusy] = useState(false);
  const [ctx, setCtx] = useState<FormCtx | null>(null);
  const form = FORMS.find((f) => f.id === formId);

  useEffect(() => {
    if (!loaded) return;
    setDisabled(settings.disabled ?? []);
    setRegistrar(settings.registrar ?? "");
  }, [loaded, settings.disabled, settings.registrar]);
  useEffect(() => {
    if (!form) return;
    setDraft(Object.fromEntries((form.texts ?? []).map((t) => [t.key, settings.texts?.[form.id]?.[t.key] ?? t.default])));
  }, [form, settings.texts]);

  const sample = families.find((f) => f.registrationTrack && (form?.tracks?.includes(f.registrationTrack) ?? true)) ?? SAMPLE;
  useEffect(() => {
    let alive = true;
    buildCtx(sample, {
      year: selectedYear?.name ?? "",
      registrar: settings.registrar?.trim() || profile?.full_name || "",
      texts: {},
      defaults: DEFAULT_TEXTS,
      institutions: [],
      recruiters: [],
      appointments,
    }).then((c) => alive && setCtx(c));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample.id, settings.registrar]);

  const preview = useMemo(() => {
    if (!ctx || !form) return "";
    const live: FormCtx = { ...ctx, t: (id, key) => (id === form.id ? (draft[key] ?? "") : ctx.t(id, key)).replace(/\{שם\}/g, ctx.s.full).replace(/\{שנה\}/g, ctx.year).replace(/\{מוסד\}/g, ctx.inst.name || "מתיבתא").replace(/\{תאריך\}/g, ctx.today) };
    return documentHtml(form.pages(live)).replace("</style>", ".fdoc{zoom:.55}</style>");
  }, [ctx, form, draft]);

  const save = async (next: { texts?: Record<string, Record<string, string>>; disabled?: string[]; registrar?: string }) => {
    setBusy(true);
    try {
      await savePrintFormsSettings({ texts: settings.texts ?? {}, disabled: settings.disabled ?? [], registrar: settings.registrar ?? "", ...next });
      await reload();
      toast.success("נשמר. הטפסים יודפסו מעכשיו עם השינוי");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!loaded)
    return (
      <div className="py-10 flex justify-center">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  return (
    <div className="space-y-6 mt-4">
      <section className="card-elev p-5 space-y-4">
        <div>
          <h3 className="font-bold text-lg">נוסחי המכתבים והטפסים</h3>
          <p className="text-sm text-muted-foreground">
            אפשר לשנות כאן את הנוסח. מילים בסוגריים מסולסלים מתמלאות לבד: <code>{"{שם}"}</code> שם התלמיד, <code>{"{שנה}"}</code> שנת הלימודים, <code>{"{מוסד}"}</code> המוסד, <code>{"{תאריך}"}</code> התאריך.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr_440px]">
          <div className="space-y-3">
            <Select value={formId} onValueChange={setFormId}>
              <SelectTrigger className="max-w-sm" aria-label="בחירת טופס">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {editable.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form?.texts?.map((t) => (
              <div key={t.key} className="space-y-1">
                <label className="text-sm font-semibold">{t.label}</label>
                <Textarea dir="rtl" rows={t.rows ?? 4} value={draft[t.key] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [t.key]: e.target.value }))} aria-label={t.label} />
              </div>
            ))}
            <div className="flex gap-2">
              <Button onClick={() => save({ texts: { ...(settings.texts ?? {}), [formId]: draft } })} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <Save size={15} />} שמירה
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  const texts = { ...(settings.texts ?? {}) };
                  delete texts[formId];
                  save({ texts });
                }}
                disabled={busy || !settings.texts?.[formId]}
              >
                <RotateCcw size={15} /> חזרה לנוסח המקורי
              </Button>
            </div>
          </div>
          <iframe title="תצוגה מקדימה" srcDoc={preview} className="w-full h-[640px] rounded-xl border bg-muted" />
        </div>
      </section>

      <section className="card-elev p-5 space-y-3" data-testid="forms-registrar">
        <div>
          <h3 className="font-bold text-lg">שם הרשם בטפסים</h3>
          <p className="text-sm text-muted-foreground">השם שיודפס ב"שם הרשם" / "נרשם ע״י". אם משאירים ריק, יודפס שם המשתמש שמדפיס.</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Input value={registrar} onChange={(e) => setRegistrar(e.target.value)} placeholder={profile?.full_name || "שם הרשם"} className="max-w-xs" aria-label="שם הרשם בטפסים" />
          <Button variant="outline" onClick={() => save({ registrar: registrar.trim() })} disabled={busy || registrar.trim() === (settings.registrar ?? "")}>
            <Save size={15} /> שמירת השם
          </Button>
        </div>
      </section>

      <section className="card-elev p-5 space-y-3">
        <div>
          <h3 className="font-bold text-lg">אילו טפסים מופיעים</h3>
          <p className="text-sm text-muted-foreground">טופס שמכבים לא יופיע ברשימת ההדפסה.</p>
        </div>
        <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {GROUP_ORDER.flatMap((g) =>
            FORMS.filter((f) => f.group === g).map((f) => (
              <label key={f.id} className="flex items-center justify-between gap-3 py-1.5 border-b">
                <span className="text-sm">
                  {f.title} <span className="text-[11px] text-muted-foreground">· {FORM_GROUP_LABELS[g]}</span>
                </span>
                <Switch checked={!disabled.includes(f.id)} onCheckedChange={(on) => setDisabled((d) => (on ? d.filter((x) => x !== f.id) : [...d, f.id]))} aria-label={f.title} />
              </label>
            )),
          )}
        </div>
        <Button variant="outline" onClick={() => save({ disabled })} disabled={busy || JSON.stringify(disabled) === JSON.stringify(settings.disabled ?? [])}>
          <Save size={15} /> שמירת הבחירה
        </Button>
      </section>
    </div>
  );
};
