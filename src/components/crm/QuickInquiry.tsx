import { DiagnosesPicker } from "@/components/crm/form/DiagnosesPicker";
import { useRegistrarName } from "@/forms/settings";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, Loader2, PhoneIncoming } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { newFamilyId, useCrm } from "@/store/crmStore";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { addLogEntry, useInstitutionsList, useRecruiters } from "@/lib/api/extras";
import { logActivity } from "@/lib/activityLog";
import { onlyDigits } from "@/lib/validation";
import {
  ALL_STAGES,
  Family,
  GRADE_LABEL,
  Grade,
  INQUIRY_SOURCE_LABELS,
  INQUIRY_SOURCE_PICK,
  PLACEMENT_LABELS,
  RegistrationTrack,
  STAGE_LABELS,
  Stage,
  WELFARE_LABELS,
} from "@/types/crm";

/** Fired by any "new inquiry" button; Index opens the dialog. */
export const openQuickInquiry = () => window.dispatchEvent(new CustomEvent("crm:new-inquiry"));

const GRADES: Grade[] = [6, 7, 8, 9, 10, 11, 12];
const empty = {
  track: "",
  yearId: "",
  firstName: "",
  lastName: "",
  gender: "",
  grade: "",
  city: "",
  motherName: "",
  motherPhone: "",
  fatherName: "",
  fatherPhone: "",
  stage: "leads",
  notes: "",
  medication: "",
  allergies: "",
  placementCommittee: "",
  placementDetail: "",
  diagnoses: "",
  welfareKnown: "",
  source: "phone",
  recruiterId: "",
  followup: "",
};
type Form = typeof empty;

const phoneKey = (p?: string) => onlyDigits(p).replace(/^972/, "0").slice(-9);

/** The inquiry card: someone called, write it down in the order of the usual message, and the student goes in as "מתעניינים". */
export const QuickInquiry = ({ open, onClose, onOpenFamily }: { open: boolean; onClose: () => void; onOpenFamily: (id: string) => void }) => {
  const { families, addFamily } = useCrm();
  const { profile, years, yearId, setYearId } = useSession();
  const registrar = useRegistrarName(profile?.full_name || "");
  const { institutions } = useInstitutionsList();
  const { recruiters } = useRecruiters();
  const recruiterName = (id: string) => recruiters.find((r) => r.id === id)?.name ?? "";
  const [f, setF] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));

  // registration can be for the current year or a later one ("שנה הבאה")
  const current = years.find((y) => y.is_current);
  const yearOptions = useMemo(
    () =>
      years
        .filter((y) => y.starts_on && (!current?.starts_on || y.starts_on >= current.starts_on))
        .sort((a, b) => (a.starts_on ?? "").localeCompare(b.starts_on ?? "")),
    [years, current],
  );
  const yearLabel = (id: string) => {
    const y = years.find((x) => x.id === id);
    if (!y) return "";
    return current && y.starts_on && current.starts_on && y.starts_on > current.starts_on ? `שנה הבאה ${y.name}` : y.name;
  };

  useEffect(() => {
    if (open) setF({ ...empty, yearId: yearId ?? current?.id ?? "" });
  }, [open, yearId, current?.id]);

  // Already in the system? (same phone, or same student name)
  const dupes = useMemo(() => {
    const phones = [phoneKey(f.fatherPhone), phoneKey(f.motherPhone)].filter((p) => p.length >= 9);
    const name = `${f.firstName.trim()} ${f.lastName.trim()}`.trim();
    const fullName = name.split(" ").length >= 2;
    if (!phones.length && !fullName) return [];
    return families
      .filter(
        (x) =>
          (phones.length && [x.fatherPhone, x.motherPhone, x.phone, x.phone2].some((p) => p && phones.includes(phoneKey(p)))) ||
          (fullName && x.studentName.replace(/\s+/g, "") === name.replace(/\s+/g, "")),
      )
      .slice(0, 3);
  }, [families, f.fatherPhone, f.motherPhone, f.firstName, f.lastName]);

  const activeTracks = institutions.filter((i) => i.is_active);
  const trackName = (k: string) => institutions.find((i) => i.key === k)?.name ?? "";

  /** The same text the office sends around on WhatsApp. */
  const asMessage = () =>
    [
      `*${[trackName(f.track) || "מוסד: ___", yearLabel(f.yearId)].filter(Boolean).join(" ")}*`,
      "",
      `*שם:* ${f.firstName}`,
      `*משפחה:* ${f.lastName}`,
      `*כיתה:* ${f.grade ? GRADE_LABEL[Number(f.grade) as Grade] : ""}`,
      `*עיר:* ${f.city}`,
      `*שם האמא:* ${f.motherName}`,
      `*טלפון:* ${f.motherPhone}`,
      `*שם האבא:* ${f.fatherName}`,
      `*טלפון:* ${f.fatherPhone}`,
      `*סטטוס:* ${STAGE_LABELS[f.stage as Stage] ?? ""}`,
      `*הערות:* ${f.notes}`,
      `*טיפול תרופתי:* ${f.medication}`,
      `*אלרגיות:* ${f.allergies}`,
      `*ועדת השמה:* ${[f.placementCommittee ? PLACEMENT_LABELS[f.placementCommittee] : "", f.placementDetail].filter(Boolean).join(" · ")}`,
      `*אבחונים:* ${f.diagnoses}`,
      `*מוכרים ברווחה:* ${f.welfareKnown ? WELFARE_LABELS[f.welfareKnown] : ""}`,
      `*דרך הגעה:* ${[INQUIRY_SOURCE_LABELS[f.source] ?? "", recruiterName(f.recruiterId)].filter(Boolean).join(" — ")}`,
    ].join("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asMessage());
      toast.success("הועתק, אפשר להדביק בוואטסאפ");
    } catch {
      toast.error("ההעתקה נכשלה");
    }
  };

  const save = async () => {
    if (!f.firstName.trim() && !f.lastName.trim()) return toast.error("כתבו את שם התלמיד/ה (לפחות שם משפחה)");
    if (onlyDigits(f.fatherPhone).length < 9 && onlyDigits(f.motherPhone).length < 9) return toast.error("חסר מספר טלפון לחזרה (אבא או אמא)");
    setSaving(true);
    try {
      const t = (s: string) => s.trim() || undefined;
      const data = {
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        studentName: `${f.firstName.trim()} ${f.lastName.trim()}`.trim(),
        grade: (Number(f.grade) || 7) as Grade,
        gender: f.gender || undefined,
        registrationTrack: (f.track || undefined) as RegistrationTrack | undefined,
        city: t(f.city),
        fatherName: t(f.fatherName),
        fatherPhone: t(f.fatherPhone),
        motherName: t(f.motherName),
        motherPhone: t(f.motherPhone),
        parentNames: [f.fatherName.trim(), f.motherName.trim()].filter(Boolean).join(" ו"),
        stage: f.stage as Stage,
        notes: t(f.notes),
        source: "inquiry",
        inquirySource: f.source,
        medication: t(f.medication),
        allergies: t(f.allergies),
        placementCommittee: f.placementCommittee || undefined,
        placementDetail: f.placementDetail.trim() || undefined,
        diagnoses: t(f.diagnoses),
        welfareKnown: f.welfareKnown || undefined,
        recruiterId: f.source === "recruiter" && f.recruiterId ? f.recruiterId : undefined,
        documents: {},
        stations: {},
      };
      const otherYear = !!f.yearId && f.yearId !== yearId;
      let id: string;
      let name = data.studentName;
      if (otherYear) {
        // a later year than the one on screen: write it straight into that year
        const row = await api.insertFamily(newFamilyId(), { ...data, schoolYearId: f.yearId } as unknown as Record<string, unknown>);
        id = row.id;
      } else {
        const created = await addFamily(data as unknown as Omit<Family, "id" | "createdAt">);
        if (!created) return;
        id = created.id;
        name = created.studentName;
      }
      logActivity("inquiry_added", `מתעניין חדש (${INQUIRY_SOURCE_LABELS[f.source] ?? f.source}${otherYear ? `, ${yearLabel(f.yearId)}` : ""}): ${name}`, id);
      // the call itself goes to the student's log, with a follow-up date if given
      await addLogEntry({
        student_id: id,
        kind: "call",
        subtype: "phone",
        participant: [f.fatherName.trim() && `אבא ${f.fatherName.trim()}`, f.motherName.trim() && `אמא ${f.motherName.trim()}`].filter(Boolean).join(", ") || undefined,
        summary: f.notes.trim() || `פנייה ראשונה (${INQUIRY_SOURCE_LABELS[f.source] ?? ""})`,
        followup_on: f.followup || null,
      }).catch(() => undefined);
      if (otherYear) {
        const target = f.yearId;
        toast.success(`${name} נוסף/ה למתעניינים של ${yearLabel(target)}`, { action: { label: `מעבר ל${yearLabel(target)}`, onClick: () => setYearId(target) } });
      } else {
        toast.success(`${name} נוסף/ה ל${STAGE_LABELS[f.stage as Stage]}`, { action: { label: "פתיחת הכרטיס", onClick: () => onOpenFamily(id) } });
      }
      onClose();
    } catch (e) {
      toast.error("השמירה נכשלה: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const text = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`qi-${k}`}>{label}</Label>
      <Input id={`qi-${k}`} value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );
  const pick = (k: keyof Form, label: string, options: [string, string][], placeholder = "בחירה") => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Select value={f[k]} onValueChange={(v) => set(k, v)}>
        <SelectTrigger aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" dir="rtl" data-testid="quick-inquiry">
        <DialogHeader>
          <DialogTitle className="font-display text-xl flex items-center gap-2">
            <PhoneIncoming className="text-primary" size={20} /> כרטיס מתעניין
          </DialogTitle>
          <DialogDescription>מישהו התקשר? ממלאים מה שיודעים. רק שם וטלפון חובה, את השאר אפשר להשלים אחר כך.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-primary/5 border border-primary/20 p-3">
            {pick(
              "track",
              "מוסד",
              activeTracks.map((i) => [i.key, i.name]),
              "עוד לא ידוע",
            )}
            {pick(
              "yearId",
              "לשנת",
              yearOptions.map((y) => [y.id, yearLabel(y.id)]),
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {text("firstName", "שם", { autoFocus: true })}
            {text("lastName", "משפחה")}
            {pick(
              "grade",
              "כיתה",
              GRADES.map((g) => [String(g), GRADE_LABEL[g]]),
            )}
            {text("city", "עיר")}
            {pick("gender", "בן / בת", [
              ["m", "בן"],
              ["f", "בת"],
            ])}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {text("motherName", "שם האמא")}
            {text("motherPhone", "טלפון אמא", { dir: "ltr", inputMode: "tel" })}
            {text("fatherName", "שם האבא")}
            {text("fatherPhone", "טלפון אבא", { dir: "ltr", inputMode: "tel" })}
          </div>

          {dupes.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 text-sm" data-testid="quick-inquiry-dupe">
              <div className="font-semibold flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                <AlertTriangle size={15} /> אולי כבר קיים במערכת:
              </div>
              <ul className="mt-1.5 space-y-1">
                {dupes.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <span>
                      {d.studentName} · {GRADE_LABEL[d.grade]}
                      {d.city ? ` · ${d.city}` : ""}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose();
                        onOpenFamily(d.id);
                      }}
                    >
                      פתיחה
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pick(
            "stage",
            "סטטוס",
            ALL_STAGES.filter((s) => s !== "complete").map((s) => [s, STAGE_LABELS[s]]),
          )}
          <div className="space-y-1">
            <Label htmlFor="qi-notes">הערות</Label>
            <Textarea id="qi-notes" rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="מה ביקשו, שאלות, מה סיכמנו…" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {text("medication", "טיפול תרופתי", { placeholder: "אין / שם התרופה" })}
            {text("allergies", "אלרגיות", { placeholder: "אין / למה" })}
            {pick(
              "placementCommittee",
              "ועדת השמה",
              Object.entries(PLACEMENT_LABELS),
            )}
            {text("placementDetail", "אפיון ועדת השמה", { placeholder: "55 / 58 / סל שעות" })}
            <div className="space-y-1 col-span-2">
              <Label>אבחונים (אפשר לבחור כמה)</Label>
              <DiagnosesPicker value={f.diagnoses} onChange={(v) => set("diagnoses", v)} />
            </div>
            {pick(
              "welfareKnown",
              "מוכרים ברווחה",
              Object.entries(WELFARE_LABELS),
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {pick(
              "source",
              "דרך הגעה",
              INQUIRY_SOURCE_PICK.map((k) => [k, INQUIRY_SOURCE_LABELS[k]]),
            )}
            {f.source === "recruiter" &&
              pick(
                "recruiterId",
                "איזה פעיל",
                recruiters.filter((r) => r.is_active).map((r) => [r.id, r.name]),
                recruiters.some((r) => r.is_active) ? "בחירה" : "אין פעילים ברשימה",
              )}
            {text("followup", "לחזור אליהם בתאריך", { type: "date" })}
          </div>
          <p className="text-[11px] text-muted-foreground">נרשם ע״י {registrar || "—"}. השיחה נשמרת ביומן של התלמיד/ה.</p>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button onClick={save} disabled={saving} className="flex-1" data-testid="quick-inquiry-save">
            {saving && <Loader2 className="animate-spin" size={16} />} שמירה
          </Button>
          <Button variant="outline" onClick={copy} disabled={saving} title="מעתיק את הכרטיס כהודעה, להעביר בוואטסאפ">
            <Copy size={15} /> העתקה לוואטסאפ
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            ביטול
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
