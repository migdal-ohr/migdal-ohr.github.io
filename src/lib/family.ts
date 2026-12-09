/** Siblings: students of one family share details.familyGroup (linked automatically by parent ID + last name). */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";

/* ---------- family sizes (how many different children each family has, all years) ---------- */

let sizes: Promise<Map<string, number>> | null = null;
let sizesAt = 0;
const loadSizes = (): Promise<Map<string, number>> => {
  if (isDemoMode()) return Promise.resolve(new Map());
  if (!sizes || Date.now() - sizesAt > 5 * 60_000) {
    sizesAt = Date.now();
    sizes = Promise.resolve(supabase.rpc("family_sizes" as never)).then(({ data, error }) => {
      if (error) throw error;
      return new Map(Object.entries((data ?? {}) as Record<string, number>));
    });
    sizes.catch(() => (sizes = null));
  }
  return sizes;
};
export const refreshFamilySizes = () => {
  sizes = null;
};

/** groupId → number of children (only families with 2+). Empty until loaded. */
export const useFamilySizes = (): Map<string, number> => {
  const [m, setM] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    let alive = true;
    loadSizes().then(
      (x) => alive && setM(x),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);
  return m;
};

/* ---------- members of one family, from every year ---------- */

export interface FamilyMember {
  id: string;
  firstName: string;
  lastName: string;
  grade: number | null;
  track: string | null;
  stage: string;
  yearId: string | null;
  photoPath: string | null;
  archived: boolean;
  outcome: string | null;
  idNumber: string | null;
  birthDate: string | null;
}

export const fetchFamilyMembers = async (group: string): Promise<FamilyMember[]> => {
  if (isDemoMode() || !group) return [];
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, grade, track, stage, school_year_id, photo_path, is_archived, id_number, birth_date, outcome:details->>outcome")
    .eq("details->>familyGroup", group)
    .limit(60);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: r.id as string,
    firstName: (r.first_name as string) ?? "",
    lastName: (r.last_name as string) ?? "",
    grade: (r.grade as number) ?? null,
    track: (r.track as string) ?? null,
    stage: r.stage as string,
    yearId: (r.school_year_id as string) ?? null,
    photoPath: (r.photo_path as string) ?? null,
    archived: !!r.is_archived,
    outcome: (r.outcome as string) ?? null,
    idNumber: (r.id_number as string) ?? null,
    birthDate: (r.birth_date as string) ?? null,
  }));
};

/** The same child can appear in several years — keep one entry per child (the latest year first). */
export const dedupeChildren = (list: FamilyMember[], yearOrder: (id: string | null) => number): FamilyMember[] => {
  const key = (m: FamilyMember) => (m.idNumber ? m.idNumber.replace(/^0+/, "") : `${m.firstName.trim()}|${m.birthDate ?? ""}`);
  const best = new Map<string, FamilyMember>();
  for (const m of list) {
    const k = key(m);
    const cur = best.get(k);
    if (!cur || yearOrder(m.yearId) > yearOrder(cur.yearId)) best.set(k, m);
  }
  return [...best.values()].sort((a, b) => (a.birthDate ?? "9999").localeCompare(b.birthDate ?? "9999"));
};

/** Ask the main screen to open a student card, switching to that student's school year if needed. */
export const openStudentAnyYear = (id: string, yearId: string | null) => window.dispatchEvent(new CustomEvent("crm:open-student", { detail: { id, yearId } }));
