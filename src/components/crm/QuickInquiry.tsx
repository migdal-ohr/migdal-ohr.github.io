import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, PhoneIncoming } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCrm } from "@/store/crmStore";
import { useSession } from "@/lib/session";
import { addLogEntry, useInstitutionsList } from "@/lib/api/extras";
import { logActivity } from "@/lib/activityLog";
import { onlyDigits } from "@/lib/validation";
import { Family, GRADE_LABEL, Grade, INQUIRY_SOURCE_LABELS, INQUIRY_SOURCE_PICK, RegistrationTrack } from "@/types/crm";

/** Fired by any "new inquiry" button; Index opens the dialog. */
export const openQuickInquiry = () => window.dispatchEvent(new CustomEvent("crm:new-inquiry"));

const GRADES: Grade[] = [6, 7, 8, 9, 10, 11, 12];
const empty = {
  firstName: "",
  lastName: "",
  gender: "",
  grade: "",
  track: "",
  city: "",
  caller: "father" as "father" | "mother",
  parentName: "",
  phone: "",
  source: "phone",
  summary: "",
  followup: "",
};

const phoneKey = (p?: string) => onlyDigits(p).replace(/^972/, "0").slice(-9);

/** Someone called: write the details in a few seconds and the student goes in as "מתעניינים". */
export const QuickInquiry = ({ open, onClose, onOpenFamily }: { open: boolean; onClose: () => void; onOpenFamily: (id: string) => void }) => {
  const { families, addFamily } = useCrm();
  const { profile } = useSession();
  const { institutions } = useInstitutionsList();
  const [f, setF] = useState(empty);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (open) setF(empty);
  }, [open]);

  // Already in the system? (same phone, or same student name)
  const dupes = useMemo(() => {
    const ph = phoneKey(f.phone);
    const name = `${f.firstName.trim()} ${f.lastName.trim()}`.trim();
    if (ph.length < 9 && name.split(" ").length < 2) return [];
    return families
      .filter(
        (x) =>
          (ph.length >= 9 && [x.fatherPhone, x.motherPhone, x.phone, x.phone2].some((p) => p && phoneKey(p) === ph)) ||
          (name.split(" ").length >= 2 && x.studentName.trim() === name),
      )
      .slice(0, 3);
  }, [families, f.phone, f.firstName, f.lastName]);

  const activeTracks = institutions.filter((i) => i.is_active);

  const save = async () => {
    if (!f.firstName.trim() && !f.lastName.trim()) return toast.error("כתבו את שם התלמיד/ה (לפחות שם משפחה)");
    if (onlyDigits(f.phone).length < 9) return toast.error("חסר מספר טלפון לחזרה");
    setSaving(true);
    try {
      const parentName = f.parentName.trim();
      const phone = f.phone.trim();
      const father = f.caller === "father";
      const created = await addFamily({
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        studentName: `${f.firstName.trim()} ${f.lastName.trim()}`.trim(),
        grade: (Number(f.grade) || 7) as Grade,
        gender: f.gender || undefined,
        registrationTrack: (f.track || undefined) as RegistrationTrack | undefined,
        city: f.city.trim() || undefined,
        fatherName: father ? parentName || undefined : undefined,
        motherName: father ? undefined : parentName || undefined,
        fatherPhone: father ? phone : undefined,
        motherPhone: father ? undefined : phone,
        parentNames: parentName,
        stage: "leads",
        source: "inquiry",
        inquirySource: f.source,
        documents: {},
        stations: {},
      } as unknown as Omit<Family, "id" | "createdAt">);
      if (!created) return;
      logActivity("inquiry_added", `מתעניין חדש (${INQUIRY_SOURCE_LABELS[f.source] ?? f.source}): ${created.studentName}`, created.id);
      // the call itself goes to the student's log, with a follow-up date if given
      const summary = f.summary.trim() || `פנייה ראשונה (${INQUIRY_SOURCE_LABELS[f.source] ?? ""})`;
      await addLogEntry({
        student_id: created.id,
        kind: "call",
        subtype: "phone",
        participant: [father ? "אבא" : "אמא", parentName].filter(Boolean).join(" "),
        summary,
        followup_on: f.followup || null,
      }).catch(() => undefined);
      toast.success(`${created.studentName} נוסף/ה למתעניינים`, {
        action: { label: "פתיחת הכרטיס", onClick: () => onOpenFamily(created.id) },
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" dir="rtl" data-testid="quick-inquiry">
        <DialogHeader>
          <DialogTitle className="font-display text-xl flex items-center gap-2">
            <PhoneIncoming className="text-primary" size={20} /> מתעניין חדש
          </DialogTitle>
          <DialogDescription>מישהו התקשר? רושמים כאן את הפרטים, והוא נכנס לרשימת המתעניינים. את שאר הפרטים משלימים אחר כך.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="text-xs font-bold text-muted-foreground mb-2 col-span-2">התלמיד/ה</legend>
            <div className="space-y-1">
              <Label htmlFor="qi-first">שם פרטי</Label>
              <Input id="qi-first" value={f.firstName} onChange={(e) => set("firstName", e.target.value)} autoFocus />
            </div>
            <div className="space-y-1">
              <Label htmlFor="qi-last">שם משפחה</Label>
              <Input id="qi-last" value={f.lastName} onChange={(e) => set("lastName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>כיתה (בשנה הבאה)</Label>
              <Select value={f.grade} onValueChange={(v) => set("grade", v)}>
                <SelectTrigger aria-label="כיתה">
                  <SelectValue placeholder="בחירה" />
                </SelectTrigger>
                <SelectContent>
                  {GRADES.map((g) => (
                    <SelectItem key={g} value={String(g)}>
                      {GRADE_LABEL[g]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>בן / בת</Label>
              <Select value={f.gender} onValueChange={(v) => set("gender", v)}>
                <SelectTrigger aria-label="בן / בת">
                  <SelectValue placeholder="בחירה" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="m">בן</SelectItem>
                  <SelectItem value="f">בת</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>מוסד</Label>
              <Select value={f.track} onValueChange={(v) => set("track", v)}>
                <SelectTrigger aria-label="מוסד">
                  <SelectValue placeholder="עוד לא ידוע" />
                </SelectTrigger>
                <SelectContent>
                  {activeTracks.map((i) => (
                    <SelectItem key={i.key} value={i.key}>
                      {i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="qi-city">עיר</Label>
              <Input id="qi-city" value={f.city} onChange={(e) => set("city", e.target.value)} />
            </div>
          </fieldset>

          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="text-xs font-bold text-muted-foreground mb-2 col-span-2">מי התקשר</legend>
            <div className="col-span-2 flex gap-2">
              {(["father", "mother"] as const).map((c) => (
                <Button key={c} type="button" size="sm" variant={f.caller === c ? "default" : "outline"} onClick={() => set("caller", c)}>
                  {c === "father" ? "אבא" : "אמא"}
                </Button>
              ))}
            </div>
            <div className="space-y-1">
              <Label htmlFor="qi-parent">שם ההורה</Label>
              <Input id="qi-parent" value={f.parentName} onChange={(e) => set("parentName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="qi-phone">טלפון *</Label>
              <Input id="qi-phone" dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div className="space-y-1 col-span-2">
              <Label>איך הגיע אלינו</Label>
              <Select value={f.source} onValueChange={(v) => set("source", v)}>
                <SelectTrigger aria-label="איך הגיע אלינו">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INQUIRY_SOURCE_PICK.map((k) => (
                    <SelectItem key={k} value={k}>
                      {INQUIRY_SOURCE_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </fieldset>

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

          <div className="space-y-1">
            <Label htmlFor="qi-summary">על מה דיברנו</Label>
            <Textarea id="qi-summary" rows={3} value={f.summary} onChange={(e) => set("summary", e.target.value)} placeholder="מה ביקשו, שאלות, מה סיכמנו…" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="qi-followup">לחזור אליהם בתאריך</Label>
            <Input id="qi-followup" type="date" value={f.followup} onChange={(e) => set("followup", e.target.value)} className="w-48" />
          </div>
          <p className="text-[11px] text-muted-foreground">נרשם ע״י {profile?.full_name || "—"}. השיחה נשמרת ביומן של התלמיד/ה.</p>
        </div>

        <div className="flex gap-2 pt-2">
          <Button onClick={save} disabled={saving} className="flex-1" data-testid="quick-inquiry-save">
            {saving && <Loader2 className="animate-spin" size={16} />} שמירה כמתעניין
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            ביטול
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
