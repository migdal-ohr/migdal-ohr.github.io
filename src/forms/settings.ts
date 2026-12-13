/** Office edits to the forms (texts + which forms are hidden), stored in app_settings "print_forms". */
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/api";
import type { PrintFormsSettings } from "./registry";

export const usePrintFormsSettings = (enabled = true) => {
  const [settings, setSettings] = useState<PrintFormsSettings>({});
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    if (isDemoMode()) return setLoaded(true);
    const { data } = await supabase.from("app_settings").select("value").eq("key", "print_forms").maybeSingle();
    setSettings(((data as { value: PrintFormsSettings } | null)?.value ?? {}) as PrintFormsSettings);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);
  return { settings, loaded, reload: load, setSettings };
};

/** The registrar name printed on forms and shown on new inquiries: the setting, else the signed-in user. */
export const useRegistrarName = (fallback: string) => {
  const { settings } = usePrintFormsSettings(true);
  return settings.registrar?.trim() || fallback;
};

export const savePrintFormsSettings = async (value: PrintFormsSettings) => {
  const { error } = await supabase.from("app_settings").upsert({ key: "print_forms", value });
  if (error) throw new Error(/permission|row-level|42501/i.test(error.message) ? "אין לך הרשאה לשנות את הטפסים" : error.message);
};
