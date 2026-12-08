/** ID-appendix (ספח) scanning: file → images, and the rules that place each child in an institution and grade. */
import type { Grade } from "@/types/crm";

export interface SlipPerson {
  firstName: string;
  lastName: string;
  idNumber: string;
  dateOfBirth: string;
  gender: "זכר" | "נקבה" | "";
  idValid: boolean;
}
export interface SlipScan {
  engine?: string;
  holder: SlipPerson;
  spouse: SlipPerson;
  street: string;
  city: string;
  children: SlipPerson[];
  totalDetected?: number;
}

/** School year the registration is for: the Gregorian year in which it starts (Sept). */
export const schoolStartYear = (yearStartsOn?: string | null): number => {
  if (yearStartsOn) {
    const d = new Date(yearStartsOn);
    if (!isNaN(+d)) return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  }
  const now = new Date();
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
};

/** Israeli school grade in a given school year: children born in calendar year B start first grade in September of B+6. */
export const gradeFor = (dobIso: string, startYear: number): number | null => {
  const d = new Date(dobIso);
  if (!dobIso || isNaN(+d)) return null;
  return startYear - d.getFullYear() - 5;
};

export const ageOn = (dobIso: string, at = new Date()): number | null => {
  const d = new Date(dobIso);
  if (!dobIso || isNaN(+d)) return null;
  let a = at.getFullYear() - d.getFullYear();
  if (at.getMonth() < d.getMonth() || (at.getMonth() === d.getMonth() && at.getDate() < d.getDate())) a--;
  return a;
};

/** Default placement — learned from the existing data (boys ו׳–ח׳ → מתיבתא, ט׳–י״ב → ישיבה קטנה, girls → אפיקי אור). */
export const suggestTrack = (gender: string, grade: number | null): string | null => {
  if (grade === null) return null;
  if (gender === "נקבה") return grade >= 7 && grade <= 12 ? "afikei_or" : null;
  if (grade >= 6 && grade <= 8) return "metivta";
  if (grade >= 9 && grade <= 12) return "yeshiva_ketana";
  return null;
};

export const isRelevantGrade = (g: number | null): g is Grade => g !== null && g >= 6 && g <= 12;

export const GRADE_HE: Record<number, string> = { 1: "א׳", 2: "ב׳", 3: "ג׳", 4: "ד׳", 5: "ה׳", 6: "ו׳", 7: "ז׳", 8: "ח׳", 9: "ט׳", 10: "י׳", 11: "י״א", 12: "י״ב" };
export const gradeText = (g: number | null): string => {
  if (g === null) return "—";
  if (g < 1) return "גן / לפני בית ספר";
  if (g > 12) return "סיים י״ב";
  return `כיתה ${GRADE_HE[g]}`;
};

const toBase64 = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });

/** Shrink big phone photos (keeps text readable, cuts upload time). */
const downscale = async (file: File, max = 2400): Promise<string> => {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 3_000_000 && file.type === "image/jpeg") return toBase64(file);
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  } catch {
    return toBase64(file);
  }
};

/** Turn an uploaded photo or PDF into JPEG pages (base64). */
export const fileToImages = async (file: File, onProgress?: (msg: string) => void): Promise<string[]> => {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return [await downscale(file)];
  const pdfjsLib = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjsLib.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const out: string[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 12); i++) {
    onProgress?.(`מעבד עמוד ${i} מתוך ${pdf.numPages}...`);
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport, canvas }).promise;
    out.push(canvas.toDataURL("image/jpeg", 0.9).split(",")[1]);
  }
  return out;
};
