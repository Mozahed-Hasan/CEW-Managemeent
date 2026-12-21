import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { getAuthUser, isStealthCloaked } from "@/lib/serverAuth";

let cacheTableReady = false;

async function ensureTranslationCacheTable(sql) {
  if (cacheTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS translation_cache (
      cache_key TEXT PRIMARY KEY,
      source_text TEXT NOT NULL,
      context TEXT DEFAULT '',
      bn_text TEXT NOT NULL,
      provider TEXT DEFAULT 'ai',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  cacheTableReady = true;
}

const SYSTEM_PROMPT = `You are a professional Bengali accounting translator for "Chowdhury Engineering Works" (a metal fabrication workshop & dairy farm in Tongi, Gazipur, Bangladesh).

Your job: convert messy, typo-ridden Banglish (phonetic Bengali written in English letters) ledger entries into clean, natural, accurate, formal Bengali suitable for printed accounting reports.

Critical domain & operator typo rules:
- The operator omits vowels, mixes up letters, and occasionally types stray digits inside words:
  - "khaba9r" -> "খাবার", "basu9r" -> "বাছুর", "gtkal" -> "গতকাল"
  - "babd" / "babo" / "babod" -> "বাবদ"
  - "keba" / "krna" / "kina" / "kena" -> "কেনা"
  - "keya" / "beya" / "deya" -> "দেয়া"
  - "aba" / "nana" / "ana" -> "আনা"
  - "grur" / "gorurn" / "gorur" -> "গরুর"
  - "thake" / "theka" / "kheke" / "thaka" / "theke" -> "থেকে"
  - "pathanu" / "pathenu" / "pathano" -> "পাঠানো"
  - "madome" / "madyme" / "madyome" -> "মাধ্যমে"
  - "nogot" / "nogod" -> "নগদ", "jma" / "joma" -> "জমা"
  - "komison" / "komishon" -> "কমিশন", "lass" / "less" -> "লেস"
  - "ousod" / "ousud" / "oushud" -> "ওষুধ"
  - "vushi" / "vusi" / "voshi" / "bushi" -> "ভুষি"
  - "sailes" / "siles" -> "সাইলেজ", "fid" -> "ফিড", "dud" -> "দুধ"
  - "kura" -> "কুড়া", "khoil" / "khol" -> "খৈল", "kher" / "khar" -> "খড়"
  - "kyel" / "koyel" -> "কয়েল", "trank" / "trunk" -> "ট্রাঙ্ক"
  - "palla" -> "পাল্লা", "plet" -> "প্লেট", "lejar" -> "লেজার", "scrow" -> "স্ক্রু"
  - "nong" / "no:" / "n:" -> "নং", "memor" -> "মেমোর", "vara" -> "ভাড়া"
- Bank & acronym spellings in standard Bangladeshi Bengali:
  - "IFIC" / "I F I C" / "IFIC Bank" -> "আইএফআইসি" / "আইএফআইসি ব্যাংক" (NEVER "ইফিসি" or "ই ফ ই সি")
  - "DBBL" / "Dutch-Bangla Bank" -> "ডাচ-বাংলা ব্যাংক"
  - "UCB" / "United Commercial Bank" -> "ইউসিবি ব্যাংক"
  - "City Bank" / "The City Bank" -> "সিটি ব্যাংক"
  - "Southeast Bank" -> "সাউথইস্ট ব্যাংক"
  - "Bank Deposit" -> "ব্যাংক জমা" (NOT "ব্যাংক ডিপোজিট")
  - "PVC" / "P V C" -> "পিভিসি", "SS" -> "এসএস", "MS" -> "এমএস"
- Deduplicate repeated names/phrases naturally if present (e.g. "Jony - Salary - Jony" -> "বেতন - জনি", "IFIC Bank - Bank Deposit - IFIC Bank" -> "ব্যাংক জমা - আইএফআইসি ব্যাংক").
- Use the "context" field carefully:
  - If context is "Farm" / "খামার" (or mentions cutting/animals/grass feed), "gash" means "ঘাস" (grass), NOT "গ্যাস" (gas).
  - If context is workshop/transport/general, "gash" means "গ্যাস" (gas).
- Attach Bengali case markers naturally ("office ar bazar" -> "অফিসের বাজার", "Arafat vai ke" -> "আরাফাত ভাইকে", "bkash a" -> "বিকাশে").
- Convert all numeric digits to Bengali digits (০-৯), except strict system IDs like "CID-...", "CUST-...", "ACC-...".
- Output ONLY pure formal Bengali script (keep strict IDs/codes untouched). Do NOT add explanations, notes, or leftover English words.

Input format: JSON object mapping string index keys ("0", "1", ...) to { "text": "...", "context": "..." }.
Output format: STRICT JSON object mapping the exact same keys to their translated Bengali string, e.g. { "0": "গরুর খাবার আনা (ভুষি)", "1": "খামারে পলিথিন কেনা বাবদ" }.`;

function parseJsonObject(rawText) {
  if (!rawText) return null;
  let cleaned = String(rawText).trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      if (
        parsed.translations &&
        typeof parsed.translations === "object" &&
        !Array.isArray(parsed.translations) &&
        parsed["0"] === undefined
      ) {
        return parsed.translations;
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options, timeoutMs = 7500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function translateWithGemini(batch, apiKey) {
  const payloadObj = {};
  batch.forEach((item, idx) => {
    payloadObj[String(idx)] = { text: item.text, context: item.context || "" };
  });

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: JSON.stringify(payloadObj) }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
    },
  });

  const models = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-3.5-flash-lite", "gemini-flash-latest"];
  let lastErr = null;
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetchWithTimeout(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body,
      }, 6000);
      if (!res.ok) {
        lastErr = new Error(`Gemini ${model} HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const parsed = parseJsonObject(text);
      if (parsed) return { parsed, provider: model };
      lastErr = new Error(`Gemini ${model} returned unparseable JSON`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Gemini translation failed");
}

async function translateWithGroq(batch, apiKey) {
  const payloadObj = {};
  batch.forEach((item, idx) => {
    payloadObj[String(idx)] = { text: item.text, context: item.context || "" };
  });

  const res = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(payloadObj) },
      ],
    }),
  }, 7500);

  if (!res.ok) {
    throw new Error(`Groq HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  const parsed = parseJsonObject(text);
  if (!parsed) throw new Error("Groq returned unparseable JSON");
  return { parsed, provider: "groq-llama-3.3-70b" };
}

export async function POST(req) {
  try {
    if (await isStealthCloaked(req)) {
      return NextResponse.json({ ok: true, provider: "none", translations: {} });
    }

    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    // Deduplicate and sanitize items (capped at 100 per request for Vercel Hobby safety)
    const seen = new Set();
    const items = [];
    for (const raw of rawItems.slice(0, 100)) {
      const text = String(raw?.text ?? "").trim();
      const context = String(raw?.context ?? "").trim();
      const key = String(raw?.key ?? (context ? `${context}::${text}` : text)).trim();
      if (!text || !key || seen.has(key)) continue;
      seen.add(key);
      items.push({ key, text, context });
    }

    if (items.length === 0) {
      return NextResponse.json({ ok: true, provider: "none", cachedCount: 0, translations: {} });
    }

    const sql = getSql();
    const translations = {};
    let cachedCount = 0;

    // Step A: Persistent PostgreSQL cache lookup
    try {
      await ensureTranslationCacheTable(sql);
      const keys = items.map((it) => it.key);
      const cachedRows = await sql`
        SELECT cache_key, bn_text
        FROM translation_cache
        WHERE cache_key IN ${sql(keys)}
      `;
      cachedRows.forEach((row) => {
        if (row?.cache_key && row?.bn_text) {
          translations[row.cache_key] = row.bn_text;
          cachedCount += 1;
        }
      });
    } catch (cacheErr) {
      console.warn("translation_cache lookup failed:", cacheErr.message);
    }

    const misses = items.filter((it) => !translations[it.key]);
    if (misses.length === 0) {
      return NextResponse.json({
        ok: true,
        provider: "cache",
        cachedCount,
        aiTranslatedCount: 0,
        translations,
      });
    }

    // Step B: AI translation for cache misses (60-item batches, up to 2 parallel)
    const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
    const groqKey = (process.env.GROQ_API_KEY || "").trim();

    if (!geminiKey && !groqKey) {
      return NextResponse.json({
        ok: true,
        provider: "none",
        cachedCount,
        aiTranslatedCount: 0,
        translations,
      });
    }

    let usedProvider = "none";
    let aiTranslatedCount = 0;
    const toUpsert = [];
    const batchSize = 60;
    const batches = [];
    for (let i = 0; i < misses.length; i += batchSize) {
      batches.push(misses.slice(i, i + batchSize));
    }

    await Promise.all(
      batches.map(async (batch) => {
        try {
          const result = geminiKey
            ? await translateWithGemini(batch, geminiKey)
            : await translateWithGroq(batch, groqKey);
          usedProvider = result.provider;
          batch.forEach((item, idx) => {
            const val = String(result.parsed[String(idx)] ?? "").trim();
            if (val) {
              translations[item.key] = val;
              toUpsert.push({
                cache_key: item.key,
                source_text: item.text,
                context: item.context || "",
                bn_text: val,
                provider: usedProvider,
              });
              aiTranslatedCount += 1;
            }
          });
        } catch (aiErr) {
          console.warn("AI batch translation failed:", aiErr.message);
          // If Gemini failed and Groq key exists, fallback to Groq for this batch
          if (geminiKey && groqKey) {
            try {
              const groqRes = await translateWithGroq(batch, groqKey);
              usedProvider = groqRes.provider;
              batch.forEach((item, idx) => {
                const val = String(groqRes.parsed[String(idx)] ?? "").trim();
                if (val) {
                  translations[item.key] = val;
                  toUpsert.push({
                    cache_key: item.key,
                    source_text: item.text,
                    context: item.context || "",
                    bn_text: val,
                    provider: usedProvider,
                  });
                  aiTranslatedCount += 1;
                }
              });
            } catch (groqErr) {
              console.warn("Groq fallback failed:", groqErr.message);
            }
          }
        }
      })
    );

    // Persist all newly translated rows in ONE single bulk SQL upsert
    const dedupedUpsert = Array.from(
      new Map(toUpsert.map((r) => [r.cache_key, r])).values()
    );
    if (dedupedUpsert.length > 0) {
      try {
        await ensureTranslationCacheTable(sql);
        await sql`
          INSERT INTO translation_cache ${sql(
            dedupedUpsert,
            "cache_key",
            "source_text",
            "context",
            "bn_text",
            "provider"
          )}
          ON CONFLICT (cache_key) DO UPDATE
          SET bn_text = EXCLUDED.bn_text,
              provider = EXCLUDED.provider,
              updated_at = now()
        `;
      } catch (saveErr) {
        console.warn("translation_cache bulk save failed:", saveErr.message);
      }
    }

    return NextResponse.json({
      ok: true,
      provider: usedProvider,
      cachedCount,
      aiTranslatedCount,
      translations,
    });
  } catch (err) {
    console.error("/api/translate-bn error:", err);
    return NextResponse.json({ ok: false, error: err.message, translations: {} }, { status: 500 });
  }
}
