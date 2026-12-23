/** Small HTML builders for the form templates. Everything is plain HTML + tables, so the same markup
 *  works on screen, in print, in the PDF and when opened in Word. */

export const esc = (v: unknown): string =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const NB = "&nbsp;";

/** A filled-in value on a line (or an empty line to fill by hand). w = minimum width in px. */
export const fill = (v: unknown, w = 120): string => {
  const s = String(v ?? "").trim();
  return `<span class="fl" style="min-width:${w}px">${s ? esc(s) : NB.repeat(Math.max(4, Math.round(w / 6)))}</span>`;
};

/** label + value on a line */
export const lf = (label: string, v: unknown, w = 120): string => `<span class="lf">${esc(label)}${label.endsWith("?") ? "" : ":"} ${fill(v, w)}</span>`;

/** empty writing lines */
export const lines = (n: number): string => Array.from({ length: n }, () => `<p class="ln">${NB}</p>`).join("");

/** a question with its answer line beside it (+ extra writing lines); a known answer is printed in */
export const q = (label: string, n = 1, answer?: string): string =>
  label.length > 70
    ? `<p class="q">${esc(label)}</p>${answer ? `<p class="ln ans">${esc(answer)}</p>${lines(Math.max(0, n - 1))}` : lines(n)}`
    : `<table class="qa"><tr><td class="ql">${esc(label)}</td><td class="qv">${answer ? esc(answer) : NB}</td></tr></table>${lines(Math.max(0, n - 1))}`;

/** guidance text (small, grey) + writing lines */
export const guide = (title: string, hint: string, n: number): string => `<p class="q"><b>${esc(title)}</b> <span class="small muted">${esc(hint)}</span></p>${lines(n)}`;

export const cb = (on?: boolean | null): string => `<span class="cb">${on ? "☑" : "☐"}</span>`;

/** "כן / לא" with the known answer marked */
export const yn = (v?: boolean | null, yes = "כן", no = "לא"): string =>
  `<span class="yn">${v === true ? `<b class="mk">${yes}</b>` : yes} / ${v === false ? `<b class="mk">${no}</b>` : no}</span>`;

/** options separated by "/" with the chosen one marked */
export const pick = (opts: string[], chosen?: string | null): string =>
  `<span class="yn">${opts.map((o) => (chosen && o === chosen ? `<b class="mk">${esc(o)}</b>` : esc(o))).join(" / ")}</span>`;

export const checks = (items: { label: string; on?: boolean }[], cols = 1): string => {
  if (cols <= 1) return items.map((i) => `<div class="ck">${cb(i.on)} ${esc(i.label)}</div>`).join("");
  const rows: string[] = [];
  for (let r = 0; r < Math.ceil(items.length / cols); r++) {
    rows.push(
      `<tr>${Array.from({ length: cols }, (_, c) => {
        const it = items[r * cols + c];
        return `<td>${it ? `${cb(it.on)} ${esc(it.label)}` : ""}</td>`;
      }).join("")}</tr>`,
    );
  }
  return `<table class="plain ckgrid">${rows.join("")}</table>`;
};

export const sec = (title: string): string => `<div class="sec">${esc(title)}</div>`;
export const p = (text: string, cls = ""): string => `<p${cls ? ` class="${cls}"` : ""}>${text}</p>`;

/** paragraphs from editable text (one paragraph per line) */
export const paras = (text: string, cls = ""): string =>
  text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<p${cls ? ` class="${cls}"` : ""}>${esc(l)}</p>`)
    .join("");

/** bordered grid: each cell = label (small) over value */
export type Cell = { l: string; v?: unknown; span?: number; w?: string; raw?: string };
export const grid = (rows: Cell[][], cls = ""): string =>
  `<table class="g ${cls}">${rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (c) =>
              `<td${c.span ? ` colspan="${c.span}"` : ""}${c.w ? ` style="width:${c.w}"` : ""}><span class="lbl">${esc(c.l)}</span><div class="val">${
                c.raw ?? (esc(c.v ?? "") || NB)
              }</div></td>`,
          )
          .join("")}</tr>`,
    )
    .join("")}</table>`;

/** table with a header row and N empty (or given) rows */
export const table = (head: string[], body: (string | undefined)[][] = [], emptyRows = 0, widths?: string[]): string => {
  const th = `<tr>${head.map((h, i) => `<th${widths?.[i] ? ` style="width:${widths[i]}"` : ""}>${esc(h)}</th>`).join("")}</tr>`;
  const rows = [...body, ...Array.from({ length: emptyRows }, () => head.map(() => ""))]
    .map((r) => `<tr>${head.map((_, i) => `<td>${r[i] ? esc(r[i]) : NB}</td>`).join("")}</tr>`)
    .join("");
  return `<table class="g t">${th}${rows}</table>`;
};

/** signature line(s) */
/** signature row; an item can be [label, value] to print a known value (like today's date) */
export const signs = (items: (string | [string, string])[]): string =>
  `<table class="plain sigs"><tr>${items
    .map((it) => (typeof it === "string" ? [it, ""] : it))
    .map(([s, v]) => `<td>${esc(s)}: ${fill(v, 140)}</td>`)
    .join("")}</tr></table>`;

/** two columns side by side (plain table) */
export const cols2 = (a: string, b: string): string => `<table class="plain c2"><tr><td>${a}</td><td>${b}</td></tr></table>`;

/** a field printed over an official form page: x,y in % of the page from the top-left; w = max width % */
export const at = (x: number, y: number, v: unknown, opts: { size?: number; w?: number; center?: boolean } = {}): string => {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const style = [`left:${x}%`, `top:${y}%`, opts.size ? `font-size:${opts.size}px` : "", opts.w ? `width:${opts.w}%` : "", opts.center ? "text-align:center" : ""]
    .filter(Boolean)
    .join(";");
  return `<div class="ov" style="${style}">${esc(s)}</div>`;
};
/** a ✓ over an official form box */
export const atMark = (x: number, y: number, on: boolean | undefined | null): string => (on ? `<div class="ov mk" style="left:${x}%;top:${y}%">✓</div>` : "");

/** one line of editable text with light marks: **bold** and __underline__ */
export const rich = (line: string): string =>
  esc(line)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/__(.+?)__/g, "<u>$1</u>");

/** editable text split into its non-empty lines */
export const textLines = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
