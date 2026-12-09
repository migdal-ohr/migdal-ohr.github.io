import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { Camera, CheckCircle2, Loader2, ScanLine, UserPlus, Heart } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GRADE_LABEL, Grade, REGISTRATION_TRACK_LABELS, REGISTRATION_TRACK_ORDER } from "@/types/crm";
import { isValidIsraeliPhone } from "@/lib/whatsapp";
import { isValidIsraeliId } from "@/lib/validation";
import { fileToImages, gradeFor, gradeText, schoolStartYear, suggestTrack, type SlipPerson } from "@/lib/slip";
import { getFamilyInvite, getFormInfo, scanPublicSlip, type FamilyInvite, type FormInfo, type PublicSlip } from "@/lib/publicForm";
import { cn } from "@/lib/utils";

const GRADES = (Object.keys(GRADE_LABEL).map(Number) as Grade[]).sort((a, b) => a - b);

const EMPTY_CHILD = { firstName: "", studentId: "", birthDate: "", gender: "", grade: "", registrationTrack: "", notes: "" };
const EMPTY_PARENTS = {
  lastName: "",
  city: "",
  fatherName: "",
  fatherPhone: "",
  fatherIdNumber: "",
  motherName: "",
  motherPhone: "",
  motherIdNumber: "",
};

/**
 * Public page: parents register → a new lead appears in the CRM instantly.
 * Optional: a photo of the ID appendix fills the form (and the younger siblings are kept for the coming years).
 * `?f=<token>` is a family's personal link (from the "siblings on the way" campaign): the family is recognised.
 */
const Register = () => {
  const invite = useMemo(() => new URLSearchParams(window.location.search).get("f") ?? "", []);
  const [info, setInfo] = useState<FormInfo | null>(null);
  const [family, setFamily] = useState<FamilyInvite | null>(null);
  const [c, setC] = useState(EMPTY_CHILD);
  const [p, setP] = useState(EMPTY_PARENTS);
  const [website, setWebsite] = useState(""); // honeypot — real people never fill it
  const [state, setState] = useState<"form" | "sending" | "done" | "exists">("form");
  const [error, setError] = useState("");
  const [slip, setSlip] = useState<PublicSlip | null>(null);
  const [scanBusy, setScanBusy] = useState("");
  const [scanError, setScanError] = useState("");
  const [picked, setPicked] = useState<string>("");
  const [registered, setRegistered] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const setChild = (k: keyof typeof c, v: string) => setC((x) => ({ ...x, [k]: v }));
  const setPar = (k: keyof typeof p, v: string) => setP((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    getFormInfo().then(setInfo);
    if (invite)
      getFamilyInvite(invite).then((fam) => {
        if (!fam) return;
        setFamily(fam);
        setP((x) => ({
          ...x,
          lastName: x.lastName || fam.lastName || "",
          fatherName: x.fatherName || fam.fatherName || "",
          motherName: x.motherName || fam.motherName || "",
          city: x.city || fam.city || "",
        }));
      });
  }, [invite]);

  const startYear = info?.startYear ?? schoolStartYear();
  const tracks = info?.institutions?.length ? info.institutions : REGISTRATION_TRACK_ORDER.map((k) => ({ key: k, name: REGISTRATION_TRACK_LABELS[k] }));

  /** Children on the appendix: who can register now, and how many little ones are kept for later. */
  const kids = useMemo(() => {
    const list = (slip?.children ?? []).map((k) => ({ ...k, grade: gradeFor(k.dateOfBirth, startYear) }));
    const relevant = list.filter((k) => k.grade !== null && k.grade >= 6 && k.grade <= 12 && !(k.gender === "נקבה" && k.grade < 7));
    const young = list.filter((k) => k.grade !== null && (k.gender === "נקבה" ? k.grade < 7 : k.grade < 6));
    return { relevant, young };
  }, [slip, startYear]);

  const onSlip = async (file?: File) => {
    if (!file) return;
    setScanError("");
    setScanBusy("מכינים את התמונה…");
    try {
      const images = await fileToImages(file, setScanBusy);
      setScanBusy("קוראים את הספח… (עד חצי דקה)");
      const r = await scanPublicSlip(images);
      setSlip(r);
      if (r.read === false) {
        setScanError("התמונה נשמרה אצלנו, אבל לא הצלחנו לקרוא אותה אוטומטית. נא למלא את הפרטים ידנית.");
        return;
      }
      // parents: the holder is usually the father
      const holderIsMother = r.holder?.gender === "נקבה" || (!r.holder?.gender && r.spouse?.gender === "זכר");
      const father = (holderIsMother ? r.spouse : r.holder) as SlipPerson | undefined;
      const mother = (holderIsMother ? r.holder : r.spouse) as SlipPerson | undefined;
      setP((x) => ({
        ...x,
        lastName: x.lastName || r.holder?.lastName || "",
        city: x.city || r.city || "",
        fatherName: x.fatherName || father?.firstName || "",
        fatherIdNumber: x.fatherIdNumber || (father?.idValid ? father.idNumber : ""),
        motherName: x.motherName || mother?.firstName || "",
        motherIdNumber: x.motherIdNumber || (mother?.idValid ? mother.idNumber : ""),
      }));
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "הסריקה לא הצליחה — אפשר להמשיך למלא ידנית");
    } finally {
      setScanBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const pickChild = (k: SlipPerson & { grade: number | null }) => {
    setPicked(k.idNumber || k.firstName);
    const g = k.grade !== null && k.grade >= 6 && k.grade <= 12 ? String(k.grade) : "";
    setC((x) => ({
      ...x,
      firstName: k.firstName,
      studentId: k.idValid ? k.idNumber : "",
      birthDate: k.dateOfBirth,
      gender: k.gender === "נקבה" ? "f" : k.gender === "זכר" ? "m" : "",
      grade: g,
      registrationTrack: suggestTrack(k.gender, k.grade) ?? x.registrationTrack,
    }));
    if (k.lastName && !p.lastName) setPar("lastName", k.lastName);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (website) return setState("done");
    if (!c.firstName.trim() || !p.lastName.trim()) return setError("נא למלא שם פרטי ושם משפחה של התלמיד/ה");
    if (!c.grade) return setError("נא לבחור כיתה");
    if (!family && !p.fatherPhone && !p.motherPhone) return setError("נא למלא לפחות מספר טלפון אחד");
    for (const ph of [p.fatherPhone, p.motherPhone]) if (ph && !isValidIsraeliPhone(ph)) return setError(`מספר הטלפון ${ph} אינו תקין`);
    if (c.studentId && !isValidIsraeliId(c.studentId)) return setError("מספר תעודת הזהות של התלמיד/ה אינו תקין — נא לבדוק שוב");
    if (p.fatherIdNumber && !isValidIsraeliId(p.fatherIdNumber)) return setError("מספר תעודת הזהות של האב אינו תקין");
    if (p.motherIdNumber && !isValidIsraeliId(p.motherIdNumber)) return setError("מספר תעודת הזהות של האם אינו תקין");
    setState("sending");
    try {
      const r = await api.publicRegister({ ...c, ...p, invite, upload: slip?.uploadId ?? "" });
      setRegistered((x) => [...x, c.firstName]);
      setState(r === "exists" ? "exists" : "done");
    } catch (err) {
      setState("form");
      const m = err instanceof Error ? err.message : "";
      setError(m.includes("rate") ? "יש עומס כרגע, נסו שוב בעוד כמה דקות" : "השליחה נכשלה. נסו שוב או התקשרו למזכירות.");
    }
  };

  /** Another child of the same family: parents, photo and personal link stay. */
  const another = () => {
    setC(EMPTY_CHILD);
    setPicked("");
    setState("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-soft p-4 py-10">
      <div className="max-w-xl mx-auto bg-card rounded-2xl border shadow-card p-6 sm:p-8">
        <div className="text-center mb-6">
          <Logo className="mx-auto size-20 mb-3" />
          <h1 className="font-display text-2xl font-bold">הרשמה למוסדות מגדל אור{info?.yearName ? ` · ${info.yearName}` : ""}</h1>
          <p className="text-sm text-muted-foreground mt-1">מתיבתא · ישיבה קטנה · מאור ישראל — מגדל העמק</p>
        </div>

        {family && state === "form" && (
          <div className="mb-5 rounded-xl border border-violet-300 bg-violet-50 dark:bg-violet-950/30 p-3 text-sm flex gap-2" data-testid="register-family">
            <Heart className="text-violet-600 shrink-0" size={18} />
            <span>
              שלום למשפחת <b>{family.lastName}</b>! שמחים שאתם ממשיכים איתנו. חלק מהפרטים כבר אצלנו — נשאר רק למלא את פרטי הילד/ה.
            </span>
          </div>
        )}

        {state === "done" || state === "exists" ? (
          <div className="text-center py-8 space-y-3" data-testid="register-done">
            <CheckCircle2 className="mx-auto text-success" size={64} />
            <h2 className="font-display text-xl font-bold">תודה! הפרטים התקבלו</h2>
            <p className="text-muted-foreground">
              {state === "exists" ? "התלמיד/ה כבר רשום/ה אצלנו — " : ""}צוות הרישום ייצור אתכם קשר בהקדם לתיאום פגישת רישום.
            </p>
            {kids.young.length > 0 && (
              <p className="text-sm text-muted-foreground">שמרנו גם את האחים הקטנים — נזכור אותם כשיגיעו לגיל.</p>
            )}
            <Button variant="outline" onClick={another} className="gap-2">
              <UserPlus size={16} /> לרשום עוד ילד/ה מהמשפחה
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 relative">
            <div className="rounded-xl border-2 border-dashed p-4 bg-muted/30 space-y-3" data-testid="register-slip">
              <div className="flex items-start gap-3">
                <ScanLine className="text-primary shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-semibold">רוצים לחסוך הקלדה? צלמו את ספח תעודת הזהות</div>
                  <div className="text-muted-foreground">נמלא את הפרטים בשבילכם — רק לבדוק ולשלוח. הצילום נשמר אצל צוות הרישום בלבד.</div>
                </div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf,.pdf"
                className="hidden"
                data-testid="register-slip-input"
                onChange={(e) => onSlip(e.target.files?.[0])}
              />
              <Button type="button" variant="outline" className="w-full gap-2 bg-card" disabled={!!scanBusy} onClick={() => fileRef.current?.click()}>
                {scanBusy ? <Loader2 className="animate-spin" size={16} /> : <Camera size={16} />}
                {scanBusy || (slip ? "צילום אחר" : "צילום / העלאת ספח")}
              </Button>
              {scanError && <p className="text-sm text-warning-foreground bg-warning-soft rounded-lg p-2">{scanError}</p>}
              {slip?.read && (
                <div className="space-y-2">
                  {kids.relevant.length > 0 ? (
                    <>
                      <div className="text-sm font-semibold">מי נרשם/ת?</div>
                      <div className="flex flex-wrap gap-2">
                        {kids.relevant.map((k) => {
                          const id = k.idNumber || k.firstName;
                          const done = registered.includes(k.firstName);
                          return (
                            <button
                              type="button"
                              key={id}
                              disabled={done}
                              onClick={() => pickChild(k)}
                              className={cn(
                                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                                picked === id ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted",
                                done && "opacity-50",
                              )}
                            >
                              {k.firstName} · {gradeText(k.grade)}
                              {done ? " ✓" : ""}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">לא מצאנו בספח ילד/ה בגיל הרישום — אפשר למלא ידנית.</p>
                  )}
                  {kids.young.length > 0 && (
                    <p className="text-xs text-muted-foreground" data-testid="register-young">
                      {kids.young.length === 1 ? "אח/ות קטן/ה אחד/ת" : `${kids.young.length} אחים קטנים`} — נשמור אצלנו לשנים הבאות.
                    </p>
                  )}
                </div>
              )}
            </div>

            <fieldset className="space-y-3">
              <legend className="font-semibold mb-2">פרטי התלמיד/ה</legend>
              <div className="grid grid-cols-2 gap-3">
                <F label="שם פרטי *">
                  <Input value={c.firstName} onChange={(e) => setChild("firstName", e.target.value)} maxLength={40} autoComplete="off" name="firstName" />
                </F>
                <F label="שם משפחה *">
                  <Input value={p.lastName} onChange={(e) => setPar("lastName", e.target.value)} maxLength={40} name="lastName" />
                </F>
                <F label="תעודת זהות">
                  <Input
                    value={c.studentId}
                    onChange={(e) => setChild("studentId", e.target.value.replace(/\D/g, ""))}
                    inputMode="numeric"
                    maxLength={9}
                    dir="ltr"
                    name="studentId"
                  />
                </F>
                <F label="תאריך לידה">
                  <Input type="date" value={c.birthDate} onChange={(e) => setChild("birthDate", e.target.value)} dir="ltr" name="birthDate" />
                </F>
                <F label="בן / בת">
                  <Select value={c.gender} onValueChange={(v) => setChild("gender", v)}>
                    <SelectTrigger aria-label="בן / בת">
                      <SelectValue placeholder="בחירה" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="m">בן</SelectItem>
                      <SelectItem value="f">בת</SelectItem>
                    </SelectContent>
                  </Select>
                </F>
                <F label="עיר מגורים">
                  <Input value={p.city} onChange={(e) => setPar("city", e.target.value)} maxLength={40} name="city" />
                </F>
                <F label="כיתה בשנה הבאה *">
                  <Select value={c.grade} onValueChange={(v) => setChild("grade", v)}>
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
                </F>
                <F label="מוסד מבוקש">
                  <Select value={c.registrationTrack} onValueChange={(v) => setChild("registrationTrack", v)}>
                    <SelectTrigger aria-label="מוסד">
                      <SelectValue placeholder="לא בטוחים עדיין" />
                    </SelectTrigger>
                    <SelectContent>
                      {tracks.map((t) => (
                        <SelectItem key={t.key} value={t.key}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="font-semibold mb-2">פרטי ההורים</legend>
              {family && <p className="text-xs text-muted-foreground -mt-1">הטלפונים כבר אצלנו — אפשר להשאיר ריק, או לעדכן אם השתנו.</p>}
              <div className="grid grid-cols-2 gap-3">
                <F label="שם האב">
                  <Input value={p.fatherName} onChange={(e) => setPar("fatherName", e.target.value)} maxLength={40} name="fatherName" />
                </F>
                <F label="טלפון האב">
                  <Input
                    value={p.fatherPhone}
                    onChange={(e) => setPar("fatherPhone", e.target.value)}
                    inputMode="tel"
                    dir="ltr"
                    placeholder="05X-XXXXXXX"
                    name="fatherPhone"
                  />
                </F>
                <F label="ת״ז האב">
                  <Input
                    value={p.fatherIdNumber}
                    onChange={(e) => setPar("fatherIdNumber", e.target.value.replace(/\D/g, ""))}
                    inputMode="numeric"
                    maxLength={9}
                    dir="ltr"
                    name="fatherIdNumber"
                  />
                </F>
                <div />
                <F label="שם האם">
                  <Input value={p.motherName} onChange={(e) => setPar("motherName", e.target.value)} maxLength={40} name="motherName" />
                </F>
                <F label="טלפון האם">
                  <Input
                    value={p.motherPhone}
                    onChange={(e) => setPar("motherPhone", e.target.value)}
                    inputMode="tel"
                    dir="ltr"
                    placeholder="05X-XXXXXXX"
                    name="motherPhone"
                  />
                </F>
                <F label="ת״ז האם">
                  <Input
                    value={p.motherIdNumber}
                    onChange={(e) => setPar("motherIdNumber", e.target.value.replace(/\D/g, ""))}
                    inputMode="numeric"
                    maxLength={9}
                    dir="ltr"
                    name="motherIdNumber"
                  />
                </F>
              </div>
              <p className="text-[11px] text-muted-foreground">מספרי הזהות של ההורים עוזרים לנו לזהות אחים שכבר לומדים אצלנו.</p>
            </fieldset>

            <F label="משהו שחשוב לנו לדעת? (לא חובה)">
              <Textarea value={c.notes} onChange={(e) => setChild("notes", e.target.value)} rows={3} maxLength={500} />
            </F>
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              name="website"
              aria-hidden
              style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", overflow: "hidden" }}
            />

            {error && (
              <p className="text-sm text-destructive font-medium" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full h-12 text-base" disabled={state === "sending" || !!scanBusy}>
              {state === "sending" && <Loader2 className="animate-spin" />}
              שליחת פרטים
            </Button>
            <p className="text-[11px] text-muted-foreground text-center">הפרטים משמשים לתהליך הרישום בלבד ונשמרים במערכת המוסד.</p>
          </form>
        )}
      </div>
    </div>
  );
};

const F = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
  </div>
);

export default Register;
