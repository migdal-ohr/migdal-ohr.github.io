/** Calls used by the public parents' form (no login). */
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import type { SlipScan } from "@/lib/slip";

export interface FormInfo {
  startYear: number | null;
  yearName: string | null;
  institutions: { key: string; name: string }[];
}
export interface FamilyInvite {
  lastName: string | null;
  fatherName: string | null;
  motherName: string | null;
  city: string | null;
}
export type PublicSlip = Partial<SlipScan> & { uploadId?: string; read?: boolean };

export const getFormInfo = async (): Promise<FormInfo | null> => {
  if (isDemoMode()) return null;
  const { data, error } = await supabase.rpc("public_form_info" as never);
  if (error || !data) return null;
  return data as unknown as FormInfo;
};

export const getFamilyInvite = async (token: string): Promise<FamilyInvite | null> => {
  if (isDemoMode() || !/^[0-9a-f-]{36}$/i.test(token)) return null;
  const { data, error } = await supabase.rpc("get_family_invite" as never, { p_token: token } as never);
  if (error || !data) return null;
  return data as unknown as FamilyInvite;
};

/** Sends the ID-appendix photo: it is kept for the staff, and read to fill the form. */
export const scanPublicSlip = async (images: string[], mimeType = "image/jpeg"): Promise<PublicSlip> => {
  if (isDemoMode()) throw new Error("בגרסת ההדגמה אין סריקה — אפשר למלא ידנית");
  const { data, error } = await supabase.functions.invoke("public-slip", { body: { images: images.slice(0, 3), mimeType } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const body = ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    throw new Error(body?.error || "הסריקה לא הצליחה — אפשר להמשיך למלא ידנית");
  }
  return data as PublicSlip;
};

/** Staff: personal registration link for a family (created once, reused). */
export const familyInviteToken = async (familyKey: string): Promise<string> => {
  const { data, error } = await supabase.rpc("create_family_invite" as never, { p_key: familyKey } as never);
  if (error) throw error;
  return String(data);
};
