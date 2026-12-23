/** Turns form pages into a printable document, a PDF, or a Word file. */
import type { FormPage } from "./types";

export const asset = (p: string) => new URL(`${import.meta.env.BASE_URL}${p}`.replace(/\/{2,}/g, "/"), window.location.href).href;
export const LETTERHEAD_IMG = { gray: "forms/letterhead-gray.jpg", blue: "forms/letterhead-blue.jpg", green: "forms/letterhead-green.jpg" } as const;

/* ------------------------------ styles ------------------------------ */

export const FORM_CSS = `
.fdoc{direction:rtl;font-family:'Heebo','Assistant',Arial,sans-serif;color:#111;font-size:14px;line-height:1.5}
.fdoc *{box-sizing:border-box}
.fdoc .page{position:relative;width:794px;height:1123px;overflow:hidden;background:#fff;margin:0 auto}
.fdoc .page.land{width:1123px;height:794px}
.fdoc .bgimg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:0}
.fdoc .body{position:absolute;z-index:1}
.fdoc .lh-gray .body{top:128px;bottom:228px;left:62px;right:62px}
.fdoc .lh-blue .body{top:176px;bottom:206px;left:70px;right:70px}
.fdoc .lh-green .body{top:150px;bottom:176px;left:40px;right:46px}
.fdoc .lh-none .body{top:38px;bottom:34px;left:48px;right:48px}
.fdoc .land.lh-none .body{top:30px;bottom:26px;left:36px;right:36px}
.fdoc p{margin:0 0 6px}
.fdoc h1{font-size:21px;font-weight:800;text-align:center;margin:4px 0 10px;text-decoration:underline;text-underline-offset:4px}
.fdoc h2{font-size:15px;font-weight:700;text-align:center;margin:0 0 10px}
.fdoc .date{text-align:left;margin-bottom:10px}
.fdoc .to{margin:6px 0 14px;font-weight:600}
.fdoc .subj{text-align:center;font-size:16px;font-weight:700;margin:10px 0 14px}
.fdoc .subj u{text-underline-offset:4px}
.fdoc .letter p.subj,.fdoc .letter p.center{text-align:center}
.fdoc .letter p{font-size:15px;line-height:1.75;margin-bottom:9px;text-align:justify}
.fdoc .sig{margin-top:26px;text-align:center;font-weight:700;font-size:15px}
.fdoc .sig small{display:block;font-weight:400;font-size:13px}
.fdoc .fl{display:inline-block;border-bottom:1px solid #333;padding:0 4px;font-weight:600;color:#0b2a6b;text-align:center;line-height:1.35;vertical-align:bottom}
.fdoc .lf{white-space:nowrap;margin-left:14px;display:inline-block;margin-bottom:5px}
.fdoc .ln{border-bottom:1px solid #8a8a8a;height:22px;margin:0}
.fdoc .ln.ans{font-weight:600;color:#0b2a6b;height:auto;min-height:23px}
.fdoc .q{margin:7px 0 0;font-weight:500}
.fdoc table.qa{margin-top:3px}
.fdoc table.qa td.ql{white-space:nowrap;width:1%;padding:0 0 0 6px;vertical-align:bottom;font-weight:500}
.fdoc table.qa td.qv{border-bottom:1px solid #8a8a8a;height:23px;vertical-align:bottom;font-weight:600;color:#0b2a6b}
.fdoc .sec{font-weight:800;font-size:15px;color:#13306e;border-bottom:2px solid #13306e;margin:12px 0 6px;padding-bottom:1px}
.fdoc .sec:first-child{margin-top:0}
.fdoc .cb{font-family:'Segoe UI Symbol','DejaVu Sans','Noto Sans Symbols2',sans-serif;font-size:15px;line-height:1}
.fdoc .ck{margin:2px 0}
.fdoc .yn .mk,.fdoc b.mk{color:#0b2a6b;border:1.5px solid #0b2a6b;border-radius:10px;padding:0 5px}
.fdoc table{border-collapse:collapse;width:100%}
.fdoc table.g td,.fdoc table.g th{border:1px solid #555;padding:2px 6px;vertical-align:top;text-align:right}
.fdoc table.g th{background:#e9edf6;font-weight:700;font-size:12.5px}
.fdoc table.t td{height:26px}
.fdoc .lbl{display:block;font-size:10.5px;color:#555;line-height:1.3}
.fdoc .val{font-weight:600;color:#0b2a6b;min-height:19px;font-size:13.5px;line-height:1.35}
.fdoc table.plain>tbody>tr>td,.fdoc table.plain>tr>td{border:0;padding:2px 4px;vertical-align:top}
.fdoc table.c2>tbody>tr>td{width:50%}
.fdoc table.ckgrid td{padding:1px 4px}
.fdoc table.sigs{margin-top:22px}
.fdoc table.sigs>tbody>tr>td{text-align:center}
.fdoc ul,.fdoc ol{margin:0 0 6px;padding-right:22px}
.fdoc li{margin-bottom:5px}
.fdoc .small{font-size:12px}
.fdoc .muted{color:#555}
.fdoc .center{text-align:center}
.fdoc .ov{position:absolute;z-index:1;font-size:14px;font-weight:600;color:#0b2a6b;white-space:nowrap;line-height:1;transform:translateY(-100%)}
.fdoc .ov.mk{font-size:17px}
.fdoc .photo{width:104px;height:132px;border:1px solid #555;display:flex;align-items:center;justify-content:center;color:#aaa;font-size:22px;overflow:hidden}
.fdoc .bsd{position:absolute;z-index:2;top:6px;right:22px;font-size:13px;font-weight:600;color:#111;line-height:1}
.fdoc .photo img{width:100%;height:100%;object-fit:cover}
`;

const PRINT_CSS = `
@page{size:A4 portrait;margin:0}
@page land{size:A4 landscape;margin:0}
html,body{margin:0;padding:0;background:#fff}
.fdoc .page{page-break-after:always;break-after:page}
.fdoc .page.land{page:land}
.fdoc .page:last-child{page-break-after:auto;break-after:auto}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media screen{body{background:#e5e7eb}.fdoc .page{margin:16px auto;box-shadow:0 2px 10px rgba(0,0,0,.18)}}
`;

/* ------------------------------ pages ------------------------------ */

/** "בס״ד" at the top right of every printed page (not on an empty back page) */
const BSD = `<div class="bsd">בס"ד</div>`;

export const pageHtml = (p: FormPage): string => {
  const lh = p.bg ? "none" : p.letterhead ?? "none";
  const bg = p.bg ? asset(`forms/bg/${p.bg}.jpg`) : lh !== "none" ? asset(LETTERHEAD_IMG[lh]) : null;
  const inner = p.bg ? p.html : `<div class="body">${p.html}</div>`;
  return `<section class="page lh-${lh}${p.landscape ? " land" : ""}">${bg ? `<img class="bgimg" src="${bg}" alt="">` : ""}${p.html ? BSD : ""}${inner}</section>`;
};

/** @font-face rules of the app (Heebo/Assistant), so a separate document uses the same fonts */
const fontFaceCss = (): string => {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of Array.from(rules)) if (r instanceof CSSFontFaceRule && /Heebo|Assistant/i.test(r.cssText)) out.push(r.cssText);
  }
  return out.join("\n");
};

/** a full HTML document (preview iframe / print) */
export const documentHtml = (pages: FormPage[], title = "טפסים"): string =>
  `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${title}</title><style>${fontFaceCss()}${FORM_CSS}${PRINT_CSS}</style></head><body><div class="fdoc">${pages
    .map(pageHtml)
    .join("")}</div></body></html>`;

const waitForAssets = async (doc: Document) => {
  await Promise.all(
    Array.from(doc.images).map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))))),
  );
  try {
    await doc.fonts?.ready;
  } catch {
    /* ignore */
  }
};

/* ------------------------------ double-sided ------------------------------ */

/**
 * For double-sided printing of several forms in one job: every form (of every student) starts on a
 * new sheet. A form with an odd number of pages gets an empty back page, so the next form never
 * lands on its back. Browsers can't switch duplex on from code: the user still picks "two-sided"
 * once in the print window.
 */
export const forDuplex = (forms: FormPage[][]): FormPage[] =>
  forms.flatMap((pages) => (pages.length % 2 ? [...pages, { html: "", letterhead: "none" as const, landscape: pages[pages.length - 1].landscape }] : pages));

/** how many sheets of paper a set of forms takes, printed double-sided */
export const sheetCount = (forms: FormPage[][]): number => forms.reduce((n, pages) => n + Math.ceil(pages.length / 2), 0);

/* ------------------------------ print ------------------------------ */

export const printPages = async (pages: FormPage[], title?: string) => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;visibility:hidden";
  document.body.appendChild(frame);
  await new Promise<void>((res) => {
    frame.onload = () => res();
    frame.srcdoc = documentHtml(pages, title);
  });
  const doc = frame.contentDocument!;
  await waitForAssets(doc);
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
  setTimeout(() => frame.remove(), 60_000);
};

/* ------------------------------ PDF ------------------------------ */

export const pagesToPdf = async (pages: FormPage[], onProgress?: (done: number, total: number) => void): Promise<Blob> => {
  const [{ toJpeg }, { PDFDocument }] = await Promise.all([import("html-to-image"), import("pdf-lib")]);
  const host = document.createElement("div");
  host.className = "fdoc";
  host.style.cssText = "position:fixed;left:-12000px;top:0;z-index:-1;pointer-events:none";
  const style = document.createElement("style");
  style.textContent = FORM_CSS;
  host.appendChild(style);
  document.body.appendChild(host);
  try {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < pages.length; i++) {
      const wrap = document.createElement("div");
      wrap.innerHTML = pageHtml(pages[i]);
      const el = wrap.firstElementChild as HTMLElement;
      host.appendChild(el);
      await waitForAssets(document);
      await Promise.all(Array.from(el.querySelectorAll("img")).map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))))));
      const land = !!pages[i].landscape;
      const dataUrl = await toJpeg(el, { quality: 0.9, pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: false });
      const jpg = await pdf.embedJpg(dataUrl);
      const [w, h] = land ? [841.89, 595.28] : [595.28, 841.89];
      pdf.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h });
      el.remove();
      onProgress?.(i + 1, pages.length);
    }
    pdf.setTitle("מגדל אור");
    const bytes = await pdf.save();
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  } finally {
    host.remove();
  }
};

/* ------------------------------ Word ------------------------------ */

const WORD_CSS = `
@page Section1{size:595.3pt 841.9pt;margin:28pt 36pt 28pt 36pt}
@page Section2{size:841.9pt 595.3pt;mso-page-orientation:landscape;margin:24pt 30pt 24pt 30pt}
div.Section1{page:Section1} div.Section2{page:Section2}
body{font-family:Arial,'David',sans-serif;font-size:11pt;direction:rtl}
p{margin:0 0 4pt 0}
h1{font-size:16pt;text-align:center;text-decoration:underline}
h2{font-size:12pt;text-align:center}
.date{text-align:left}
.subj{text-align:center;font-size:13pt;font-weight:bold}
.sig{text-align:center;font-weight:bold;margin-top:18pt}
.fl{text-decoration:underline;font-weight:bold;color:#0b2a6b}
.ln{border-bottom:solid #888 .75pt;height:16pt;margin:0}
.ans{font-weight:bold;color:#0b2a6b}
.q{margin-top:5pt}
table.qa td.ql{white-space:nowrap;width:1%}
table.qa td.qv{border-bottom:solid #888 .75pt;font-weight:bold;color:#0b2a6b}
.sec{font-weight:bold;font-size:12pt;color:#13306e;border-bottom:solid #13306e 1.5pt;margin-top:9pt}
.mk{font-weight:bold;color:#0b2a6b;text-decoration:underline}
table{border-collapse:collapse;width:100%}
table.g td,table.g th{border:solid #555 .75pt;padding:2pt 4pt;text-align:right;vertical-align:top}
table.g th{background:#e9edf6}
.lbl{font-size:8pt;color:#555}
.val{font-weight:bold;color:#0b2a6b}
.small{font-size:9pt}
.center{text-align:center}
`;

/** Images in the Word file are linked to the public site (works in Word, LibreOffice and Google Docs). */
const PUBLIC_SITE = "https://migdal-ohr.github.io/";
const publicUrl = (url: string) => {
  try {
    const u = new URL(url);
    return u.origin === window.location.origin || !/^https?:$/.test(u.protocol) ? PUBLIC_SITE + u.pathname.replace(/^\/+/, "") : url;
  } catch {
    return url;
  }
};

/** A Word document (.doc as HTML) — opens and edits in Word, LibreOffice and Google Docs. */
export const pagesToWord = async (pages: FormPage[]): Promise<Blob> => {
  const sections: string[] = [];
  for (const [i, p] of pages.entries()) {
    let html = p.html
      // the student photo is embedded data; Word cannot show it, so leave the photo box
      .replace(/<img src="data:[^"]*"[^>]*>/g, "תמונה")
      .replace(/src="([^"]+)"/g, (_, u) => `src="${publicUrl(u)}"`);
    html = html
      .replace(/<img src="([^"]+logo\.png)"[^>]*>/g, '<img src="$1" width="60" height="66">')
      .replace(/<table class="g/g, '<table border="1" cellspacing="0" cellpadding="3" class="g');
    let top = "",
      bottom = "";
    if (p.letterhead === "gray" || p.letterhead === "blue" || p.letterhead === "green") {
      top = `<p class="center"><img src="${PUBLIC_SITE}forms/lh-${p.letterhead}-top.jpg" width="595" style="width:446pt"></p>`;
      bottom = `<p class="center"><img src="${PUBLIC_SITE}forms/lh-${p.letterhead}-bottom.jpg" width="595" style="width:446pt"></p>`;
    }
    const brk = i > 0 ? `<br clear="all" style="page-break-before:always">` : "";
    sections.push(`${brk}<div class="${p.landscape ? "Section2" : "Section1"}" dir="rtl"><p style="text-align:right;margin:0">בס"ד</p>${top}${html}${bottom}</div>`);
  }
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="he"><head><meta charset="utf-8"><meta http-equiv="Content-Type" content="text/html; charset=utf-8"><title>מגדל אור</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>${WORD_CSS}</style></head><body dir="rtl" lang="HE">${sections.join("")}</body></html>`;
  return new Blob(["\ufeff", doc], { type: "application/msword" });
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
};
