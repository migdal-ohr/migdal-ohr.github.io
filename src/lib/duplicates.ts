/** Likely duplicate cards of the same student (two imports, typed twice…), and merging them. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import { onlyDigits } from "@/lib/validation";
import { useCrm } from "@/store/crmStore";
import type { Family } from "@/types/crm";

const phoneKey = (p?: string) => onlyDigits(p).replace(/^972/, "0").slice(-9);
const squash = (s?: string) => (s ?? "").replace(/[\s"'״׳-]/g, "");

/** Same last name, and the same ID number — or a matching first name with a shared phone or the same grade. */
export const isLikelyDuplicate = (a: Family, b: Family): boolean => {
  if (a.id === b.id || !squash(a.lastName) || squash(a.lastName) !== squash(b.lastName)) return false;
  const ia = onlyDigits(a.studentId);
  const ib = onlyDigits(b.studentId);
  if (ia.length >= 5 && ia === ib) return true;
  if (ia.length >= 5 && ib.length >= 5 && ia !== ib) return false; // two different ID numbers: twins / brothers
  const fa = squash(a.firstName);
  const fb = squash(b.firstName);
  const sameName = !!fa && !!fb && (fa === fb || fa.startsWith(fb) || fb.startsWith(fa));
  if (!sameName) return false;
  const pa = [a.fatherPhone, a.motherPhone].map(phoneKey).filter((p) => p.length >= 9);
  const samePhone = [b.fatherPhone, b.motherPhone].map(phoneKey).some((p) => p.length >= 9 && pa.includes(p));
  return samePhone || a.grade === b.grade;
};

const pairKey = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);

/* ---------- "not the same student" marks, shared by the whole staff ---------- */
let dismissCache: Set<string> | null = null;
const listeners = new Set<() => void>();
const loadDismissals = async () => {
  if (isDemoMode()) return (dismissCache = new Set());
  const { data } = await supabase.from("duplicate_dismissals" as never).select("a, b");
  dismissCache = new Set(((data as { a: string; b: string }[] | null) ?? []).map((r) => pairKey(r.a, r.b)));
  listeners.forEach((l) => l());
  return dismissCache;
};

export const useDismissals = () => {
  const [set, setSet] = useState<Set<string>>(dismissCache ?? new Set());
  useEffect(() => {
    const l = () => setSet(new Set(dismissCache ?? []));
    listeners.add(l);
    if (!dismissCache) loadDismissals();
    else l();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return set;
};

export const dismissGroup = async (ids: string[]) => {
  const rows: { a: string; b: string }[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const [a, b] = ids[i] < ids[j] ? [ids[i], ids[j]] : [ids[j], ids[i]];
    rows.push({ a, b });
  }
  const { error } = await supabase.from("duplicate_dismissals" as never).upsert(rows as never, { onConflict: "a,b", ignoreDuplicates: true } as never);
  if (error) throw new Error(error.message);
  await loadDismissals();
};

/** Merge `drop` into `keep` on the server: details filled, meetings/log/files moved, the duplicate archived. */
export const mergeStudents = async (keep: string, drop: string) => {
  const { error } = await supabase.rpc("merge_students" as never, { p_keep: keep, p_drop: drop } as never);
  if (error) throw new Error(error.message);
};

/** Groups of cards that look like the same student (active cards of the year on screen). */
export const useDuplicateGroups = () => {
  const { families } = useCrm();
  const dismissed = useDismissals();
  return useMemo(() => {
    const byLast = new Map<string, Family[]>();
    for (const f of families) {
      const k = squash(f.lastName);
      if (!k) continue;
      byLast.set(k, [...(byLast.get(k) ?? []), f]);
    }
    const parent = new Map<string, string>();
    const find = (x: string): string => {
      const p = parent.get(x) ?? x;
      if (p === x) return x;
      const r = find(p);
      parent.set(x, r);
      return r;
    };
    for (const list of byLast.values()) {
      if (list.length < 2) continue;
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (dismissed.has(pairKey(a.id, b.id)) || !isLikelyDuplicate(a, b)) continue;
          parent.set(find(a.id), find(b.id));
        }
    }
    const groups = new Map<string, Family[]>();
    const byId = new Map(families.map((f) => [f.id, f]));
    for (const id of parent.keys()) {
      const r = find(id);
      const f = byId.get(id);
      if (f) groups.set(r, [...(groups.get(r) ?? []), f]);
    }
    for (const [r, list] of groups) {
      const root = byId.get(r);
      if (root && !list.some((x) => x.id === r)) list.push(root);
    }
    return [...groups.values()].filter((g) => g.length > 1).sort((a, b) => a[0].lastName!.localeCompare(b[0].lastName!, "he"));
  }, [families, dismissed]);
};

/** The other cards of this student (for the warning in the card). */
export const useLikelyDuplicates = (family: Family | null | undefined) => {
  const groups = useDuplicateGroups();
  return useMemo(() => (family ? (groups.find((g) => g.some((x) => x.id === family.id)) ?? []).filter((x) => x.id !== family.id) : []), [groups, family]);
};

/** The card with the most information is the one to keep. */
export const richness = (f: Family): number =>
  (onlyDigits(f.studentId).length >= 5 ? 5 : 0) +
  (f.outcome && f.outcome !== "in_process" ? 4 : 0) +
  Object.values(f.documents ?? {}).filter(Boolean).length +
  Object.values(f.files ?? {}).reduce((n, l) => n + (l?.length ?? 0), 0) * 2 +
  (f.birthDate ? 1 : 0) +
  (f.fatherPhone ? 1 : 0) +
  (f.motherPhone ? 1 : 0) +
  ({ leads: 0, persuasion: 1, meeting: 2, documents: 3, complete: 4 }[f.stage] ?? 0);

export const refreshDismissals = loadDismissals;
export const useRefreshDismissals = () => useCallback(() => loadDismissals(), []);
