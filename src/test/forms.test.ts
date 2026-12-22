import { describe, it, expect } from "vitest";
import { forDuplex, sheetCount } from "@/forms/engine";
import { meetingOf } from "@/forms/context";
import type { FormPage } from "@/forms/types";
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
