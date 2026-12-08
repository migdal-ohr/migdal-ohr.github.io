// Reads an Israeli ID appendix (ספח תעודת זהות): the holder, the spouse, the address and EVERY child
// (boys and girls). The app decides institution/grade per child; this function only reads the document.
// AI: Claude (ANTHROPIC_API_KEY) first, Google Gemini (GEMINI_API_KEY) as fallback. No Lovable gateway.
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const MAX_PAGES = 12;
const MAX_TOTAL_BASE64 = 25 * 1024 * 1024;

const isValidIsraeliId = (raw: string): boolean => {
  const id = (raw || "").replace(/\D/g, "");
  if (id.length < 5 || id.length > 9) return false;
  const p = id.padStart(9, "0");
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let n = Number(p[i]) * ((i % 2) + 1);
    if (n > 9) n -= 9;
    sum += n;
  }
  return sum % 10 === 0;
};

const PERSON = {
  type: "object",
  additionalProperties: false,
  properties: {
    firstName: { type: "string" },
    lastName: { type: "string" },
    idNumber: { type: "string" },
    dateOfBirth: { type: "string" },
    gender: { type: "string", enum: ["זכר", "נקבה", ""] },
  },
  required: ["firstName", "lastName", "idNumber", "dateOfBirth", "gender"],
};
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    holder: PERSON,
    spouse: PERSON,
    street: { type: "string" },
    city: { type: "string" },
    children: { type: "array", items: PERSON },
  },
  required: ["holder", "spouse", "street", "city", "children"],
};

const PROMPT = [
  "You read Israeli ID card appendix pages (ספח תעודת זהות) and copy what is printed. Exact OCR, not guessing.",
  "Fill:",
  "- holder: the ID card owner (בעל התעודה) — the person whose name and ID number head the appendix.",
  "- spouse: פרטי בן/בת הזוג, if printed (else all fields empty).",
  "- street, city: the address (מען / כתובת). city = the locality name only.",
  "- children: EVERY child block (ילדים), boys AND girls, any age, in the order printed, across all pages.",
  "For every person: firstName from 'שם פרטי', lastName from 'שם משפחה' (children usually have none printed — then use the holder's last name),",
  "idNumber = the digits of 'מספר זהות' (keep leading zeros), dateOfBirth as YYYY-MM-DD from 'תאריך לידה' (convert Hebrew-month or DD/MM/YYYY formats; empty if unreadable),",
  "gender = 'זכר' or 'נקבה' exactly as printed under 'מין' (empty if not printed).",
  "Rules: take name, ID, date and gender of a child from the SAME block — never mix fields between blocks or columns.",
  "Copy Hebrew letters exactly as printed; never replace a name with a more common one. If a field is unreadable, leave it empty rather than guess.",
  "A page that is not an ID appendix gives no people.",
].join("\n");

type Person = { firstName: string; lastName: string; idNumber: string; dateOfBirth: string; gender: string };
type Scan = { holder: Person; spouse: Person; street: string; city: string; children: Person[] };

async function withClaude(key: string, images: string[], mimeType: string): Promise<Scan> {
  const client = new Anthropic({ apiKey: key, timeout: 140_000, maxRetries: 1 });
  const res = await client.beta.messages.create({
    model: Deno.env.get("SCAN_CLAUDE_MODEL") || "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{
      role: "user",
      content: [
        ...images.map((data) => ({ type: "image" as const, source: { type: "base64" as const, media_type: mimeType as "image/jpeg", data } })),
        { type: "text" as const, text: PROMPT },
      ],
    }],
  } as never) as unknown as Anthropic.Beta.BetaMessage;
  if (res.stop_reason === "refusal") throw new Error("refusal");
  const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
  return JSON.parse(text);
}

async function withGemini(key: string, images: string[], mimeType: string): Promise<Scan> {
  const models = [...new Set([Deno.env.get("SCAN_GEMINI_MODEL") || "gemini-3.8-pro", "gemini-3.5-pro", "gemini-3.8-flash", "gemini-3.5-flash"])];
  let last = "";
  const call = (model: string, withSchema: boolean) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [...images.map((data) => ({ inlineData: { mimeType, data } })), { text: PROMPT + (withSchema ? "" : `\nReturn ONLY JSON matching this schema: ${JSON.stringify(SCHEMA)}`) }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json", ...(withSchema ? { responseJsonSchema: SCHEMA } : {}), maxOutputTokens: 16000 },
      }),
      signal: AbortSignal.timeout(120_000),
    }).catch((e) => new Response(String(e), { status: 504 }));
  for (const model of models) {
    let r = await call(model, true);
    if (r.status === 400) r = await call(model, false); // older model without JSON-schema support
    const g = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = (g?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("");
      return JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim());
    }
    last = `${model} ${r.status} ${JSON.stringify(g).slice(0, 200)}`;
    console.error("gemini", last);
    if (r.status === 429) throw Object.assign(new Error("busy"), { status: 429 });
  }
  throw new Error(last || "gemini failed");
}

const clean = (p?: Partial<Person>, fallbackLast = ""): Person & { idValid: boolean } => {
  const idNumber = (p?.idNumber || "").replace(/\D/g, "");
  const dob = (p?.dateOfBirth || "").trim();
  return {
    firstName: (p?.firstName || "").trim(),
    lastName: (p?.lastName || "").trim() || fallbackLast,
    idNumber,
    dateOfBirth: /^\d{4}-\d{2}-\d{2}$/.test(dob) ? dob : "",
    gender: p?.gender === "זכר" || p?.gender === "נקבה" ? p.gender : "",
    idValid: idNumber ? isValidIsraeliId(idNumber) : false,
  };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json();
    const mimeType: string = /^image\/(jpeg|png|webp|gif)$/.test(body.mimeType) ? body.mimeType : "image/jpeg";
    const images: string[] = Array.isArray(body.images) && body.images.length ? body.images : body.imageBase64 ? [body.imageBase64] : [];
    if (!images.length) return json({ error: "לא התקבלה תמונה" }, 400);
    if (images.length > MAX_PAGES) return json({ error: `עד ${MAX_PAGES} עמודים בקובץ אחד` }, 413);
    if (images.reduce((s, b) => s + (b?.length ?? 0), 0) > MAX_TOTAL_BASE64) return json({ error: "הקובץ גדול מדי לסריקה" }, 413);

    const claudeKey = Deno.env.get("ANTHROPIC_API_KEY");
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!claudeKey && !geminiKey) return json({ error: "הסריקה עוד לא הופעלה (חסר מפתח AI). פנו למנהל המערכת." }, 503);

    let scan: Scan | null = null;
    let engine = "";
    if (claudeKey) {
      try { scan = await withClaude(claudeKey, images, mimeType); engine = "claude"; } catch (e) { console.error("claude", String(e).slice(0, 300)); }
    }
    if (!scan && geminiKey) {
      try { scan = await withGemini(geminiKey, images, mimeType); engine = "gemini"; } catch (e) {
        if ((e as { status?: number }).status === 429) return json({ error: "יותר מדי סריקות ברגע זה. נסו שוב בעוד דקה." }, 429);
        console.error("gemini", String(e).slice(0, 300));
      }
    }
    if (!scan) return json({ error: "לא הצלחתי לקרוא את הקובץ. נסו תמונה ברורה יותר." }, 502);

    const holder = clean(scan.holder);
    const family = holder.lastName;
    const children = (scan.children ?? [])
      .map((c) => clean(c, family))
      .filter((c) => c.firstName || c.idNumber)
      .map((c) => ({ ...c, fullName: [c.firstName, c.lastName].filter(Boolean).join(" ") }));
    return json({
      engine,
      holder,
      spouse: clean(scan.spouse, family),
      street: (scan.street || "").trim(),
      city: (scan.city || "").trim(),
      children,
      totalDetected: children.length,
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
  }
});
