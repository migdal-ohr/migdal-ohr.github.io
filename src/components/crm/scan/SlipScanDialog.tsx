/**
 * Scan an ID appendix (ספח) → one card per child, boys and girls, each placed in its institution and grade.
 * With a `base` student, the new cards copy that student's family details and join its sibling group.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, FileUp, Loader2, ScanLine, ShieldAlert, ShieldCheck, Sparkles, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import { useCrm } from "@/store/crmStore";
import { useSession } from "@/lib/session";
import { useInstitutionsList } from "@/lib/api/extras";
import { normalizeId } from "@/lib/validation";
import { ageOn, fileToImages, gradeFor, gradeText, isRelevantGrade, schoolStartYear, suggestTrack, type SlipPerson, type SlipScan } from "@/lib/slip";
import { emptyStations, type Family, type Grade, type RegistrationTrack } from "@/types/crm";

interface Row {
  key: string;
  child: SlipPerson;
  firstName: string;
  grade: number | null;
  track: string | null;
  selected: boolean;
  /** already a student (any year) */
  existing?: { id: string; name: string; inThisYear: boolean };
  isBase: boolean;
}

/** Family fields a sibling inherits from the student we started from. */
const FAMILY_KEYS = [
  "lastName",
  "city",
  "fatherName",
  "motherName",
  "fatherPhone",
  "motherPhone",
  "familyStatus",
  "fatherEmployment",
  "motherEmployment",
  "fatherAvrech",
  "address",
  "zip",
  "mailAddress",
  "homePhone",
  "hmo",
  "religious",
  "email",
  "fatherIdNumber",
  "fatherBirthYear",
  "fatherSchoolYears",
  "fatherAddress",
  "fatherCity",
  "fatherWhatsapp",
  "motherIdNumber",
  "motherBirthYear",
  "motherSchoolYears",
  "motherAddress",
  "motherCity",
  "motherWhatsapp",
] as const;

const empty = (v: unknown) => v === undefined || v === null || v === "";

export const SlipScanDialog = ({
  open,
  onOpenChange,
  base,
  onOpenFamily,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  base?: Family | null;
  onOpenFamily?: (id: string) => void;
}) => {
  const { addFamily, updateFamily, allFamilies } = useCrm();
  const { years, can } = useSession();
  const { institutions } = useInstitutionsList();
  const [busy, setBusy] = useState<string | null>(null);
  const [scan, setScan] = useState<SlipScan | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [fillBase, setFillBase] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const currentYear = useMemo(() => years.find((y) => y.is_current) ?? null, [years]);
  const startYear = schoolStartYear(currentYear?.starts_on);
  const trackName = (k: string | null) => institutions.find((i) => i.key === k)?.name ?? "";
  const activeInst = institutions.filter((i) => i.is_active);

  useEffect(() => {
    if (!open) {
      setScan(null);
      setRows([]);
      setBusy(null);
    }
  }, [open]);

  const familyName = scan?.holder.lastName || base?.lastName || "";
  const father = scan ? (scan.holder.gender === "נקבה" ? scan.spouse : scan.holder) : null;
  const mother = scan ? (scan.holder.gender === "נקבה" ? scan.holder : scan.spouse) : null;

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast.error("הקובץ גדול מ-20MB");
    try {
      setBusy("מכין את הקובץ...");
      const images = await fileToImages(file, setBusy);
      setBusy("קורא את הספח... (כ-15 שניות)");
      const res = await api.scanIdSlip(images, "image/jpeg");
      const kids = res.children ?? [];
      if (!kids.length) {
        toast.warning("לא נמצאו ילדים בקובץ. נסו צילום ברור יותר של הספח.");
        setBusy(null);
        return;
      }
      // who is already in the system (any school year)
      const ids = kids.map((k) => normalizeId(k.idNumber)).filter(Boolean);
      const found = new Map<string, { id: string; name: string; inThisYear: boolean }>();
      for (const f of allFamilies)
        if (f.studentId && ids.includes(normalizeId(f.studentId))) found.set(normalizeId(f.studentId), { id: f.id, name: f.studentName, inThisYear: true });
      if (!isDemoMode() && ids.length) {
        const { data } = await supabase
          .from("students")
          .select("id, id_number, first_name, last_name, school_year_id")
          .in(
            "id_number",
            ids.flatMap((i) => [i, i.replace(/^0+/, "")]),
          );
        for (const s of (data as { id: string; id_number: string; first_name: string; last_name: string; school_year_id: string | null }[]) ?? []) {
          const k = normalizeId(s.id_number);
          if (!found.has(k)) found.set(k, { id: s.id, name: `${s.first_name} ${s.last_name}`, inThisYear: s.school_year_id === currentYear?.id });
        }
      }
      const baseId = normalizeId(base?.studentId);
      setRows(
        kids.map((c, i) => {
          const grade = gradeFor(c.dateOfBirth, startYear);
          const track = suggestTrack(c.gender, grade);
          const existing = found.get(normalizeId(c.idNumber));
          const isBase = !!baseId && normalizeId(c.idNumber) === baseId;
          return {
            key: `${i}-${c.idNumber}`,
            child: c,
            firstName: c.firstName,
            grade,
            track,
            existing,
            isBase,
            selected: !!track && isRelevantGrade(grade) && !existing && !isBase,
          };
        }),
      );
      setScan(res);
    } catch (e) {
      toast.error("הסריקה נכשלה: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
      if (camRef.current) camRef.current.value = "";
    }
  };

  const setRow = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.selected && isRelevantGrade(r.grade) && r.track);
  // not yet at registration age (boys start at ו׳, girls at ז׳) — kept for the coming years
  const isYoung = (r: Row) => !r.existing && !r.isBase && r.grade !== null && r.grade < (r.child.gender === "נקבה" ? 7 : 6) && !!r.child.dateOfBirth;
  const youngCount = rows.filter(isYoung).length;

  const create = async () => {
    if (!scan || (!chosen.length && !youngCount)) return;
    setBusy(`יוצר ${chosen.length} כרטיסים...`);
    try {
      // the sibling group: the base student's group, or a new one
      const group = base?.familyGroup || base?.id || crypto.randomUUID();
      if (base && !base.familyGroup) await updateFamily(base.id, { familyGroup: group });

      const inherited = base
        ? (Object.fromEntries(FAMILY_KEYS.map((k) => [k, (base as unknown as Record<string, unknown>)[k]]).filter(([, v]) => !empty(v))) as Partial<Family>)
        : {};
      const fromSlip: Partial<Family> = {
        lastName: familyName || undefined,
        city: scan.city || undefined,
        address: scan.street || undefined,
        fatherName: father?.firstName || undefined,
        motherName: mother?.firstName || undefined,
        fatherIdNumber: father?.idNumber || undefined,
        motherIdNumber: mother?.idNumber || undefined,
        fatherBirthYear: father?.dateOfBirth ? +father.dateOfBirth.slice(0, 4) : undefined,
        motherBirthYear: mother?.dateOfBirth ? +mother.dateOfBirth.slice(0, 4) : undefined,
      };
      // base data wins; the slip fills what the base student does not have
      const shared: Partial<Family> = { ...Object.fromEntries(Object.entries(fromSlip).filter(([, v]) => !empty(v))), ...inherited };

      const made: Family[] = [];
      for (const r of chosen) {
        const lastName = shared.lastName || r.child.lastName || familyName;
        const f = await addFamily({
          ...shared,
          firstName: r.firstName.trim() || r.child.firstName,
          lastName,
          studentName: `${r.firstName.trim()} ${lastName}`.trim(),
          studentId: normalizeId(r.child.idNumber),
          birthDate: r.child.dateOfBirth || undefined,
          gender: r.child.gender === "נקבה" ? "f" : r.child.gender === "זכר" ? "m" : undefined,
          grade: r.grade as Grade,
          registrationTrack: r.track as RegistrationTrack,
          parentNames: [shared.fatherName, shared.motherName].filter(Boolean).join(" ו") || "",
          phone: shared.fatherPhone ?? "",
          stage: "leads",
          // always the registration year, even when someone is browsing an old year
          ...(currentYear ? { schoolYearId: currentYear.id } : {}),
          siblingsCount: rows.length,
          familyGroup: group,
          notes: base ? `נוסף מסריקת ספח, אח/ות של ${base.studentName}` : "נוסף מסריקת ספח",
          documents: {},
          stations: emptyStations(),
        } as Omit<Family, "id" | "createdAt">);
        if (f) made.push(f);
      }

      // younger children (not yet school age) are kept as potentials of this family, for the coming years
      const young = rows.filter(isYoung);
      if (young.length && !isDemoMode()) {
        const ids = young.map((r) => normalizeId(r.child.idNumber)).filter(Boolean);
        const { data: have } = ids.length ? await supabase.from("potentials").select("id_number").in("id_number", ids) : { data: [] };
        const known = new Set(((have as { id_number: string | null }[]) ?? []).map((h) => normalizeId(h.id_number ?? "")));
        const lastName = shared.lastName || familyName;
        const fresh = young.filter((r) => !normalizeId(r.child.idNumber) || !known.has(normalizeId(r.child.idNumber)));
        if (fresh.length)
          await supabase.from("potentials").insert(
            fresh.map((r) => ({
              full_name: `${r.firstName.trim() || r.child.firstName} ${lastName}`.trim(),
              last_name: lastName,
              id_number: normalizeId(r.child.idNumber) || null,
              date_of_birth: r.child.dateOfBirth,
              grade: Math.max(0, r.grade ?? 0),
              gender: r.child.gender === "נקבה" ? "f" : r.child.gender === "זכר" ? "m" : null,
              family_group: group,
              source: base ? `ספח — אח/ות של ${base.studentName}` : "ספח תעודת זהות",
            })) as never,
          );
      }

      // siblings already in this year's list join the same group
      for (const r of rows)
        if (r.existing?.inThisYear && r.existing.id !== base?.id) {
          const f = allFamilies.find((x) => x.id === r.existing!.id);
          if (f && !f.familyGroup) await updateFamily(f.id, { familyGroup: group });
        }

      // fill what is missing on the student we started from
      if (base && fillBase) {
        const patch: Partial<Family> = {};
        for (const [k, v] of Object.entries(fromSlip))
          if (!empty(v) && empty((base as unknown as Record<string, unknown>)[k])) (patch as Record<string, unknown>)[k] = v;
        if (empty(base.siblingsCount)) patch.siblingsCount = rows.length;
        if (Object.keys(patch).length) await updateFamily(base.id, patch);
      }

      toast.success(
        `נוצרו ${made.length} כרטיסים${made.length ? `: ${made.map((m) => m.firstName).join(", ")}` : ""}${youngCount ? ` · ${youngCount} אחים קטנים נשמרו לעתיד` : ""}`,
        {
          duration: 8000,
          action: made[0] && onOpenFamily ? { label: "פתח", onClick: () => onOpenFamily(made[0].id) } : undefined,
        },
      );
      onOpenChange(false);
    } catch (e) {
      toast.error("יצירת הכרטיסים נכשלה: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine size={20} className="text-primary" /> סריקת ספח תעודת זהות
          </DialogTitle>
          <DialogDescription>
            {base ? `האחים של ${base.studentName} יקבלו כרטיס עם פרטי המשפחה שלו.` : "כל ילד בספח מקבל כרטיס משלו, במוסד ובכיתה שמתאימים לגיל."}
          </DialogDescription>
        </DialogHeader>

        {busy ? (
          <div className="py-16 flex flex-col items-center gap-3 text-center" role="status">
            <Loader2 className="size-10 text-primary animate-spin" />
            <p className="font-medium">{busy}</p>
          </div>
        ) : !scan ? (
          <div className="grid gap-3 sm:grid-cols-2 py-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
              data-testid="slip-file"
            />
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center gap-2 hover:border-primary hover:bg-primary/5 transition-colors"
            >
              <FileUp className="text-primary" size={32} />
              <span className="font-semibold text-lg">העלאת קובץ</span>
              <span className="text-sm text-muted-foreground">תמונה או PDF (אפשר לגרור לכאן)</span>
            </button>
            <button
              type="button"
              onClick={() => camRef.current?.click()}
              className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center gap-2 hover:border-primary hover:bg-primary/5 transition-colors"
            >
              <Camera className="text-primary" size={32} />
              <span className="font-semibold text-lg">צילום בטלפון</span>
              <span className="text-sm text-muted-foreground">מצלמים את הספח ישר מהמכשיר</span>
            </button>
            <p className="sm:col-span-2 text-xs text-muted-foreground flex items-center gap-1">
              <Sparkles size={13} /> המערכת קוראת את השמות, מספרי הזהות ותאריכי הלידה. לפני השמירה הכול מוצג לבדיקה.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/50 p-3 text-sm grid gap-1 sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">משפחה: </span>
                <b>{familyName || "—"}</b>
              </div>
              <div>
                <span className="text-muted-foreground">כתובת: </span>
                {[scan.street, scan.city].filter(Boolean).join(", ") || "—"}
              </div>
              <div>
                <span className="text-muted-foreground">אבא: </span>
                {father?.firstName || "—"}{" "}
                {father?.idNumber && (
                  <span dir="ltr" className="text-muted-foreground">
                    ({father.idNumber})
                  </span>
                )}
              </div>
              <div>
                <span className="text-muted-foreground">אמא: </span>
                {mother?.firstName || "—"}{" "}
                {mother?.idNumber && (
                  <span dir="ltr" className="text-muted-foreground">
                    ({mother.idNumber})
                  </span>
                )}
              </div>
              {base && (
                <label className="sm:col-span-2 flex items-center gap-2 mt-1 cursor-pointer">
                  <Checkbox checked={fillBase} onCheckedChange={(v) => setFillBase(!!v)} />
                  להשלים את הפרטים החסרים גם בכרטיס של {base.studentName}
                </label>
              )}
            </div>

            <div>
              <h3 className="font-semibold flex items-center gap-2 mb-2">
                <Users size={16} /> {rows.length} ילדים בספח
              </h3>
              <ul className="space-y-2">
                {rows.map((r) => {
                  const age = ageOn(r.child.dateOfBirth);
                  const blocked = !!r.existing || r.isBase;
                  const girl = r.child.gender === "נקבה";
                  return (
                    <li key={r.key} className={`rounded-xl border p-3 ${r.selected ? "border-primary bg-primary/5" : "bg-card"}`} data-testid="slip-row">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Checkbox
                          checked={r.selected}
                          disabled={blocked}
                          onCheckedChange={(v) => setRow(r.key, { selected: !!v })}
                          aria-label={`ליצור כרטיס ל${r.firstName}`}
                        />
                        <span
                          className={`size-8 rounded-full grid place-items-center text-sm font-bold ${girl ? "bg-pink-100 text-pink-700" : "bg-sky-100 text-sky-700"}`}
                          aria-hidden
                        >
                          {girl ? "בת" : "בן"}
                        </span>
                        <Input value={r.firstName} onChange={(e) => setRow(r.key, { firstName: e.target.value })} className="w-28 h-9" aria-label="שם פרטי" />
                        <span className="text-sm text-muted-foreground">
                          {age !== null ? `גיל ${age}` : "גיל לא ידוע"} · {gradeText(r.grade)}
                        </span>
                        <span
                          className="text-xs inline-flex items-center gap-1"
                          dir="ltr"
                          title={r.child.idValid ? "מספר זהות תקין" : "מספר זהות לא תקין, כדאי לבדוק"}
                        >
                          {r.child.idNumber || "—"}
                          {r.child.idNumber &&
                            (r.child.idValid ? <ShieldCheck size={14} className="text-emerald-600" /> : <ShieldAlert size={14} className="text-amber-600" />)}
                        </span>
                        <span className="ms-auto">
                          {r.isBase ? (
                            <span className="text-xs rounded-full bg-muted px-2 py-1">זה התלמיד הנוכחי</span>
                          ) : r.existing ? (
                            <button
                              className="text-xs rounded-full bg-amber-100 text-amber-900 px-2 py-1 hover:underline"
                              onClick={() => onOpenFamily?.(r.existing!.id)}
                              type="button"
                            >
                              כבר במערכת{r.existing.inThisYear ? "" : " (שנה אחרת)"}
                            </button>
                          ) : null}
                        </span>
                      </div>
                      {!blocked && (
                        <div className="flex flex-wrap items-center gap-2 mt-2 ps-9">
                          <Select
                            value={r.track ?? "none"}
                            onValueChange={(v) => setRow(r.key, { track: v === "none" ? null : v, selected: v !== "none" && isRelevantGrade(r.grade) })}
                          >
                            <SelectTrigger className="w-44 h-9" aria-label="מוסד">
                              <SelectValue placeholder="מוסד" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">לא לרשום</SelectItem>
                              {activeInst.map((i) => (
                                <SelectItem key={i.key} value={i.key}>
                                  {i.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select
                            value={r.grade !== null && r.grade >= 6 && r.grade <= 12 ? String(r.grade) : "none"}
                            onValueChange={(v) => setRow(r.key, { grade: v === "none" ? null : +v, selected: v !== "none" && !!r.track })}
                          >
                            <SelectTrigger className="w-32 h-9" aria-label="כיתה">
                              <SelectValue placeholder="כיתה" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">לא בגיל</SelectItem>
                              {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                                <SelectItem key={g} value={String(g)}>
                                  {gradeText(g)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!r.track && (
                            <span className="text-xs text-muted-foreground">{isRelevantGrade(r.grade) ? "בחרו מוסד כדי לרשום" : "לא בגיל של המוסדות"}</span>
                          )}
                          {r.track && <span className="text-xs text-muted-foreground">יירשם ל{trackName(r.track)}</span>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-between border-t pt-3">
              <Button variant="ghost" onClick={() => setScan(null)}>
                סריקה אחרת
              </Button>
              <Button onClick={create} disabled={(!chosen.length && !youngCount) || !can.add} size="lg" data-testid="slip-create">
                {chosen.length ? <UserPlus size={18} /> : <Check size={18} />}
                {chosen.length ? `יצירת ${chosen.length} כרטיסים` : youngCount ? "שמירת האחים הקטנים" : "לא נבחרו ילדים"}
              </Button>
            </div>
            {youngCount > 0 && (
              <p className="text-xs text-muted-foreground" data-testid="slip-young">
                {youngCount} אחים קטנים (עוד לא בגיל רישום) יישמרו ברשימת הפוטנציאליים של המשפחה — כדי שנדע עליהם כשיגיעו לגיל.
              </p>
            )}
            {currentYear && <p className="text-xs text-muted-foreground">הכיתות מחושבות לשנת {currentYear.name}. אפשר לשנות כל שורה לפני השמירה.</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
