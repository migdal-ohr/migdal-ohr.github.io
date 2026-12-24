import { describe, it, expect } from "vitest";
import { forDuplex, sheetCount } from "@/forms/engine";
import { meetingOf } from "@/forms/context";
import type { FormPage, FormCtx } from "@/forms/types";
import { FORM_BY_ID, DEFAULT_TEXTS } from "@/forms/registry";
import { rich } from "@/forms/h";
import type { Family } from "@/types/crm";

const pg = (n: string, landscape = false): FormPage => ({ html: n, landscape });

describe("double-sided printing", () => {
  it("adds an empty back page only after forms with an odd number of pages", () => {
    const out = forDuplex([[pg("a1")], [pg("b1"), pg("b2")], [pg("c1"), pg("c2"), pg("c3")]]);
    expect(out.map((p) => p.html)).toEqual(["a1", "", "b1", "b2", "c1", "c2", "c3", ""]);
  });
  it("keeps a landscape form's empty back page landscape", () => {
    const out = forDuplex([[pg("x", true)]]);
    expect(out[1]).toMatchObject({ html: "", landscape: true, letterhead: "none" });
  });
  it("counts sheets", () => {
    expect(sheetCount([[pg("a")], [pg("b"), pg("c")], [pg("d"), pg("e"), pg("f")]])).toBe(4);
  });
});

describe("registration meeting date on forms", () => {
  const f = { id: "s1" } as Family;
  it("is empty with no meeting", () => {
    expect(meetingOf(f, [{ familyId: "other", date: "2026-12-24T08:00:00Z" }])).toBe("");
    expect(meetingOf(f)).toBe("");
  });
  it("takes the student's latest registration meeting", () => {
    const s = meetingOf(f, [
      { familyId: "s1", date: "2026-11-02T08:00:00Z" },
      { familyId: "s1", date: "2026-12-24T08:00:00Z" },
      { familyId: "s2", date: "2027-01-05T08:00:00Z" },
    ]);
    expect(s).toContain("24");
    expect(s).toContain("12");
    expect(s).toContain("2026");
  });
});

describe("start-of-year letters", () => {
  const ctxFor = (year: string) =>
    ({
      year,
      t: (form: string, key: string) => (DEFAULT_TEXTS[form]?.[key] ?? "").replace(/\{שנה\}/g, year),
    }) as unknown as FormCtx;
  it("are in the forms list, one page each; the dorm letter takes the chosen year", () => {
    for (const id of ["dormLetter", "yearUpdates"]) expect(FORM_BY_ID[id].pages(ctxFor('תשפ"ח'))).toHaveLength(1);
    expect(FORM_BY_ID.dormLetter.pages(ctxFor('תשפ"ח'))[0].html).toContain("תשפ&quot;ח");
  });
  it("keeps the updates letter's own year, so it matches its dates until the office edits them", () => {
    const html = FORM_BY_ID.yearUpdates.pages(ctxFor('תשפ"ח'))[0].html;
    expect(html).toContain("תשפ&quot;ז");
    expect(html).not.toContain("תשפ&quot;ח");
  });
  it("uses the colour letterhead and keeps bold and underlined words", () => {
    const [p] = FORM_BY_ID.yearUpdates.pages(ctxFor('תשפ"ז'));
    expect(p.letterhead).toBe("green");
    expect(p.html).toContain("<b>תחילת השנה</b>");
    expect(p.html).toContain("<u>ישראל דנן</u>");
    expect(p.html).not.toContain("**");
  });
  it("marks text safely", () => {
    expect(rich("**a** <x> __b__")).toBe("<b>a</b> &lt;x&gt; <u>b</u>");
  });
});
