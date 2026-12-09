// Public version of the ID-appendix reader, used by the parents' registration form (no login).
// Protected by a global hourly cap and size limits; the photo is kept privately for the registration staff.
// AI: Claude (ANTHROPIC_API_KEY) first, Google Gemini (GEMINI_API_KEY) as fallback.
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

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

const PUBLIC_MAX_PAGES = 3;
const PUBLIC_MAX_BASE64 = 9 * 1024 * 1024;
const HOURLY_CAP = 40;

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** Photos of forms that were never sent are deleted after 2 days. */
async function cleanupAbandoned(admin: ReturnType<typeof createClient>) {
  const before = new Date(Date.now() - 2 * 86400_000).toISOString();
  const { data } = await admin.from("public_uploads").select("id, path").is("student_id", null).lt("created_at", before).limit(20);
  if (!data?.length) return;
  await admin.storage.from("student-docs").remove(data.map((u) => u.path));
  await admin.from("public_uploads").delete().in("id", data.map((u) => u.id));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    await cleanupAbandoned(admin).catch((e) => console.error("cleanup", String(e).slice(0, 200)));
    const body = await req.json().catch(() => ({}));
    if (body?.website) return json({ error: "bad request" }, 400); // honeypot
    const mimeType: string = /^image\/(jpeg|png|webp)$/.test(body.mimeType) ? body.mimeType : "image/jpeg";
    const images: string[] = Array.isArray(body.images) ? body.images.filter((x: unknown) => typeof x === "string" && x.length > 1000) : [];
    if (!images.length) return json({ error: "לא התקבלה תמונה" }, 400);
    if (images.length > PUBLIC_MAX_PAGES) return json({ error: `עד ${PUBLIC_MAX_PAGES} תמונות` }, 413);
    if (images.reduce((s, b) => s + b.length, 0) > PUBLIC_MAX_BASE64) return json({ error: "התמונה גדולה מדי" }, 413);

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await admin.from("public_uploads").select("id", { count: "exact", head: true }).gte("created_at", since);
    if ((count ?? 0) >= HOURLY_CAP) return json({ error: "יש עומס כרגע. אפשר להמשיך למלא את הטופס ידנית." }, 429);

    // keep the photo (first page) for the registration staff
    const id = crypto.randomUUID();
    const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    const path = `public/${id}.${ext}`;
    const up = await admin.storage.from("student-docs").upload(path, b64ToBytes(images[0]), { contentType: mimeType, upsert: false });
    if (up.error) return json({ error: "שמירת התמונה נכשלה" }, 500);
    await admin.from("public_uploads").insert({ id, path });

    const claudeKey = Deno.env.get("ANTHROPIC_API_KEY");
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    let scan: Scan | null = null;
    if (claudeKey) {
      try { scan = await withClaude(claudeKey, images, mimeType); } catch (e) { console.error("claude", String(e).slice(0, 300)); }
    }
    if (!scan && geminiKey) {
      try { scan = await withGemini(geminiKey, images, mimeType); } catch (e) { console.error("gemini", String(e).slice(0, 300)); }
    }
    // the photo is kept even if reading failed — the staff will read it
    if (!scan) return json({ uploadId: id, read: false });

    const holder = clean(scan.holder);
    const family = holder.lastName;
    const children = (scan.children ?? []).map((c) => clean(c, family)).filter((c) => c.firstName || c.idNumber);
    const result = { holder, spouse: clean(scan.spouse, family), street: (scan.street || "").trim(), city: (scan.city || "").trim(), children };
    await admin.from("public_uploads").update({ extract: result }).eq("id", id);
    return json({ uploadId: id, read: true, ...result });
  } catch (err) {
    console.error("public-slip", String(err).slice(0, 300));
    return json({ error: "משהו השתבש. אפשר להמשיך למלא את הטופס ידנית." }, 500);
  }
});
