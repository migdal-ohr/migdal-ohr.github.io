import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Printer, FileDown, FileType, Loader2, MessageSquare, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session";
import { useCrm } from "@/store/crmStore";
import { useInstitutionsList, useRecruiters } from "@/lib/api/extras";
import { logActivity } from "@/lib/activityLog";
import { waLink } from "@/lib/whatsapp";
import type { Family } from "@/types/crm";
import { FORMS, GROUP_ORDER, DEFAULT_TEXTS, KITS } from "@/forms/registry";
import { FORM_GROUP_LABELS, type FormCtx, type FormPage } from "@/forms/types";
import { buildCtx } from "@/forms/context";
import { documentHtml, downloadBlob, forDuplex, pagesToPdf, pagesToWord, printPages, sheetCount } from "@/forms/engine";
import { usePrintFormsSettings } from "@/forms/settings";


const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").trim();

/** double-sided printing, remembered on this device */
const DUPLEX_KEY = "forms.duplex";
const readDuplex = () => {
  try {
    return localStorage.getItem(DUPLEX_KEY) === "1";
  } catch {
    return false;
  }
};

export const FormsDialog = ({ families, open, onClose }: { families: Family[]; open: boolean; onClose: () => void }) => {
  const { profile, selectedYear } = useSession();
  const { institutions } = useInstitutionsList();
  const { recruiters } = useRecruiters();
  const { appointments } = useCrm();
  const [duplex, setDuplexState] = useState(readDuplex);
  const setDuplex = (on: boolean) => {
    setDuplexState(on);
    try {
      localStorage.setItem(DUPLEX_KEY, on ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  const { settings } = usePrintFormsSettings(open);
  const [chosen, setChosen] = useState<string[]>([]);
  const [ctxs, setCtxs] = useState<FormCtx[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const single = families.length === 1 ? families[0] : null;
  const famKey = families.map((f) => `${f.id}:${f.updatedAt ?? ""}`).join(",");
  const famIds = useMemo(() => new Set(families.map((f) => f.id)), [famKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const meetings = useMemo(() => appointments.filter((a) => famIds.has(a.familyId)), [appointments, famIds]);
  const meetKey = meetings.map((a) => `${a.familyId}:${a.date}`).join(",");
  const tracks = useMemo(() => [...new Set(families.map((f) => f.registrationTrack).filter(Boolean))] as string[], [families]);
  const available = useMemo(() => FORMS.filter((f) => !settings.disabled?.includes(f.id)), [settings.disabled]);
  const suggested = (id: string) => {
    const f = available.find((x) => x.id === id);
    return !!f?.tracks?.length && f.tracks.some((t) => tracks.includes(t));
  };

  // build the data of every student once per opening
  useEffect(() => {
    if (open) setChosen([]);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    setCtxs(null);
    let alive = true;
    (async () => {
      const opts = {
        year: selectedYear?.name ?? "",
        registrar: settings.registrar?.trim() || profile?.full_name || profile?.email || "",
        texts: settings.texts ?? {},
        defaults: DEFAULT_TEXTS,
        institutions,
        recruiters,
        appointments: meetings,
      };
      const out: FormCtx[] = [];
      for (const [i, f] of families.entries()) {
        if (families.length > 3) setProgress(`מכין נתונים ${i + 1}/${families.length}`);
        out.push(await buildCtx(f, opts));
      }
      if (alive) {
        setCtxs(out);
        setProgress("");
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, famKey, settings.texts, settings.registrar, institutions.length, recruiters.length, meetKey]);

  /** one entry per printed form (each picked form for each student), in print order */
  const formsFor = (ids: string[], list: FormCtx[] = ctxs ?? []): FormPage[][] =>
    list.flatMap((c) => ids.map((id) => available.find((f) => f.id === id)?.pages(c) ?? []).filter((p) => p.length));
  const pagesFor = (ids: string[], list: FormCtx[] = ctxs ?? []): FormPage[] => formsFor(ids, list).flat();
  /** pages for paper: with double-sided on, each form starts on a new sheet */
  const paperPages = (ids: string[]) => (duplex ? forDuplex(formsFor(ids)) : pagesFor(ids));

  // print in the order the forms were picked (a kit keeps its own order)
  const order = (ids: string[]) => ids.filter((id) => available.some((f) => f.id === id));
  const ids = order(chosen);
  const previewHtml = useMemo(() => {
    if (!ctxs?.length || !ids.length) return "";
    return documentHtml(pagesFor(ids, [ctxs[0]])).replace("</style>", ".fdoc{zoom:.62}@media screen{.fdoc .page{margin:10px auto}}</style>");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctxs, ids.join(",")]);

  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const fileBase = () => {
    const formPart = ids.length === 1 ? available.find((f) => f.id === ids[0])?.title ?? "טפסים" : "טפסים";
    return safeName(single ? `${single.studentName} - ${formPart}` : `${formPart} - ${families.length} תלמידים`);
  };
  const logIt = (what: string) => {
    const titles = ids.map((id) => available.find((f) => f.id === id)?.title).join(", ");
    if (single) logActivity("forms_printed", `${what}: ${titles} — ${single.studentName}`, single.id);
    else logActivity("forms_printed", `${what}: ${titles} — ${families.length} תלמידים`);
  };

  const run = async (kind: "print" | "pdf" | "word" | "whatsapp") => {
    if (!ctxs || !ids.length) return;
    setBusy(kind);
    try {
      if (kind === "print") {
        await printPages(paperPages(ids), fileBase());
        logIt(duplex ? "הדפסה דו-צדדית" : "הדפסה");
        if (duplex) toast.info("בחלון ההדפסה בחרו \"דו-צדדי\" (הדפסה משני צידי הדף)", { duration: 9000 });
      } else if (kind === "word") {
        const wordIds = ids.filter((id) => available.find((f) => f.id === id)?.word !== false);
        if (!wordIds.length) return void toast.error("הטפסים הרשמיים יוצאים רק כ־PDF או להדפסה");
        downloadBlob(await pagesToWord(pagesFor(wordIds)), `${fileBase()}.doc`);
        if (wordIds.length < ids.length) toast.info("טפסי משרד החינוך והבנק לא נכללו בקובץ ה־Word (הם יוצאים כ־PDF בלבד)");
        logIt("Word");
      } else {
        const pages = kind === "pdf" ? paperPages(ids) : pagesFor(ids);
        const blob = await pagesToPdf(pages, (d, t) => setProgress(`יוצר PDF: עמוד ${d}/${t}`));
        const name = `${fileBase()}.pdf`;
        if (kind === "pdf") {
          downloadBlob(blob, name);
          logIt("PDF");
        } else {
          const file = new File([blob], name, { type: "application/pdf" });
          const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
          if (nav.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: name });
          } else {
            downloadBlob(blob, name);
            const phone = single?.fatherPhone || single?.motherPhone || single?.phone;
            if (phone) window.open(waLink(phone, `שלום, מצורפים הטפסים של ${single?.studentName}. — ${"מגדל אור"}`), "_blank");
            toast.info("הקובץ ירד למחשב. בוואטסאפ שנפתח לחצו על 📎 וצרפו אותו.", { duration: 9000 });
          }
          logIt("וואטסאפ");
        }
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("הפעולה נכשלה: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const groups = GROUP_ORDER.map((g) => ({ g, forms: available.filter((f) => f.group === g) })).filter((x) => x.forms.length);
  const firstForms = ctxs?.length && ids.length ? formsFor(ids, [ctxs[0]]) : [];
  const pageCount = firstForms.flat().length * families.length;
  const sheets = sheetCount(firstForms) * families.length;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-6xl p-0 gap-0 overflow-hidden" dir="rtl">
        <DialogHeader className="p-4 pb-3 border-b">
          <DialogTitle className="text-right flex items-center gap-2">
            <FileText className="text-primary" size={20} /> טפסים והדפסה
            <span className="text-sm font-normal text-muted-foreground">{single ? single.studentName : `${families.length} תלמידים`}</span>
          </DialogTitle>
          <DialogDescription className="text-right">מסמנים טפסים, רואים תצוגה מקדימה, ומדפיסים או מורידים. הפרטים ממולאים לבד מהכרטיס.</DialogDescription>
        </DialogHeader>
        <div className="grid md:grid-cols-[300px_1fr] h-[min(72vh,760px)]">
          <div className="border-l overflow-y-auto p-3 space-y-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-muted-foreground">ערכות מוכנות</div>
              {KITS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  title={k.hint}
                  onClick={() => setChosen(k.forms.filter((id) => available.some((f) => f.id === id)))}
                  className="w-full flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-right text-sm hover:bg-muted"
                >
                  <Sparkles size={14} className="text-primary shrink-0" />
                  <span className="min-w-0">
                    <span className="block font-semibold">{k.title}</span>
                    <span className="block text-[11px] text-muted-foreground truncate">{k.hint}</span>
                  </span>
                </button>
              ))}
              {chosen.length > 0 && (
                <Button size="sm" variant="ghost" className="h-7" onClick={() => setChosen([])}>
                  ניקוי הבחירה
                </Button>
              )}
            </div>
            {groups.map(({ g, forms }) => (
              <div key={g}>
                <div className="text-[11px] font-bold text-muted-foreground mb-1">{FORM_GROUP_LABELS[g]}</div>
                {forms.map((f) => (
                  <label key={f.id} className={cn("flex items-start gap-2 rounded-lg px-2 py-1.5 cursor-pointer hover:bg-muted", chosen.includes(f.id) && "bg-primary/10")}>
                    <Checkbox checked={chosen.includes(f.id)} onCheckedChange={() => toggle(f.id)} className="mt-0.5" aria-label={f.title} />
                    <span className="text-sm leading-tight">
                      {f.title}
                      {suggested(f.id) && <span className="mr-1 text-[10px] rounded bg-emerald-100 text-emerald-800 px-1">מתאים</span>}
                      {f.hint && <span className="block text-[11px] text-muted-foreground">{f.hint}</span>}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          <div className="bg-muted/40 relative min-h-[300px]">
            {!ctxs ? (
              <div className="absolute inset-0 flex items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="animate-spin" /> {progress || "מכין את הנתונים…"}
              </div>
            ) : !ids.length ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground text-center p-6">
                <FileText size={40} className="opacity-40" />
                סמנו טפסים מהרשימה כדי לראות אותם כאן
              </div>
            ) : (
              <iframe ref={frame} title="תצוגה מקדימה" srcDoc={previewHtml} className="w-full h-full border-0" data-testid="forms-preview" />
            )}
            {families.length > 1 && ids.length > 0 && (
              <div className="absolute top-2 right-2 text-xs rounded-lg bg-background/90 border px-2 py-1">תצוגה של התלמיד הראשון · בקובץ יהיו כל {families.length} התלמידים</div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 p-3 border-t">
          <span className="text-sm text-muted-foreground ms-1">
            {progress || (pageCount ? (duplex ? `${pageCount} עמודים · ${sheets} דפים` : `${pageCount} עמודים`) : "")}
          </span>
          <label className="flex items-center gap-2 text-sm cursor-pointer" title="כל טופס מתחיל בדף חדש, וטופס של כמה עמודים מודפס משני הצדדים. בחלון ההדפסה בוחרים פעם אחת: דו-צדדי">
            <Switch checked={duplex} onCheckedChange={setDuplex} aria-label="הדפסה דו-צדדית" data-testid="duplex-switch" />
            הדפסה דו-צדדית
          </label>
          <div className="me-auto" />
          <Button onClick={() => run("print")} disabled={!ids.length || !!busy || !ctxs}>
            {busy === "print" ? <Loader2 className="animate-spin" /> : <Printer size={16} />} הדפסה
          </Button>
          <Button variant="outline" onClick={() => run("pdf")} disabled={!ids.length || !!busy || !ctxs}>
            {busy === "pdf" ? <Loader2 className="animate-spin" /> : <FileDown size={16} />} PDF
          </Button>
          <Button variant="outline" onClick={() => run("word")} disabled={!ids.length || !!busy || !ctxs}>
            {busy === "word" ? <Loader2 className="animate-spin" /> : <FileType size={16} />} Word
          </Button>
          {single && (
            <Button variant="outline" onClick={() => run("whatsapp")} disabled={!ids.length || !!busy || !ctxs}>
              {busy === "whatsapp" ? <Loader2 className="animate-spin" /> : <MessageSquare size={16} className="text-[#25D366]" />} וואטסאפ
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
