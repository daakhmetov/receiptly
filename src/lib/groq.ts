import { SCAN_PROMPT, parseScan, recheckPrompt, type ScanResult } from "./scan.ts";
import { itemsTotal, repairScan, scanGap } from "./receipt.ts";

/**
 * Reads a receipt photo with an open-weight vision model on Groq (free tier,
 * OpenAI-compatible API). Groq retires models regularly, so if the configured one is
 * gone we ask the API which models this key can use and fall back to the next
 * vision model on the list.
 */
const API = process.env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1";
export const VISION_MODELS = [
  "qwen/qwen3.8-27b",
  "qwen/qwen3.6-27b",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "meta-llama/llama-4-scout-17b-16e-instruct",
];

let resolvedModel: string | null = null;

export class ScanError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

function headers() {
  return { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" };
}

async function availableVisionModel(exclude: string): Promise<string | null> {
  const res = await fetch(`${API}/models`, { headers: headers() });
  if (!res.ok) return null;
  const data = (await res.json()) as { data?: { id: string; active?: boolean }[] };
  const ids = new Set((data.data ?? []).filter((m) => m.active !== false).map((m) => m.id));
  return VISION_MODELS.find((id) => id !== exclude && ids.has(id)) ?? null;
}

function request(model: string, image: string, jsonMode: boolean, prompt = SCAN_PROMPT) {
  return fetch(`${API}/chat/completions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_completion_tokens: 4096,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: image } },
          ],
        },
      ],
    }),
  });
}

/** Pulls the JSON object out of a reply, dropping <think> blocks and ``` fences if present. */
export function extractJson(content: string): unknown {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

async function readOnce(image: string, prompt: string): Promise<{ scan: ScanResult; model: string }> {
  if (!process.env.GROQ_API_KEY) throw new ScanError("GROQ_API_KEY is not set on the server.", 503);

  let model = resolvedModel ?? process.env.GROQ_VISION_MODEL ?? VISION_MODELS[0];
  let jsonMode = true;
  let res = await request(model, image, jsonMode, prompt);

  for (let attempt = 0; attempt < 2 && (res.status === 400 || res.status === 404); attempt++) {
    const body = await res.clone().text();
    if (body.includes("model_not_found") || body.includes("decommissioned") || body.includes("does not support image")) {
      const next = await availableVisionModel(model);
      if (!next) break;
      console.warn(`Groq model "${model}" unavailable, using "${next}". Set GROQ_VISION_MODEL to silence this.`);
      model = resolvedModel = next;
    } else if (body.includes("json_validate_failed") && jsonMode) {
      // JSON mode occasionally rejects a long reply; retry once in plain mode and parse it ourselves.
      jsonMode = false;
    } else break;
    res = await request(model, image, jsonMode, prompt);
  }

  if (res.status === 401) throw new ScanError("The server's GROQ_API_KEY is invalid.", 500);
  if (res.status === 429) throw new ScanError("The free AI quota is busy right now. Try again in a minute.", 429);
  if (res.status === 413) throw new ScanError("The photo is too large. Try a closer, smaller shot.", 413);
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Groq error", res.status, detail.slice(0, 500));
    throw new ScanError(`The AI service returned an error (${res.status}). Try again.`, 502);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const scan = parseScan(extractJson(data.choices?.[0]?.message?.content ?? ""));
  if (!scan) throw new ScanError("The AI reply couldn't be read. Try again or retake the photo.", 502);
  return { scan, model };
}

/**
 * Reads a receipt, then checks the arithmetic:
 * 1. lines whose total disagrees with qty × unit price are repaired when that fixes the total;
 * 2. if the items still don't add up to the printed total, the model is shown its own reading
 *    and the gap and asked to re-read the image once. The reading closer to the total wins.
 */
export async function scanReceipt(image: string): Promise<{ scan: ScanResult; model: string; passes: number; fixed: number }> {
  const first = await readOnce(image, SCAN_PROMPT);
  let best = repairScan(first.scan);
  let passes = 1;
  if (best.scan.isReceipt && scanGap(best.scan) >= 1 && best.scan.items.length > 0) {
    try {
      const second = await readOnce(image, recheckPrompt(best.scan, itemsTotal(best.scan.items)));
      passes = 2;
      const repaired = repairScan(second.scan);
      if (repaired.scan.isReceipt && repaired.scan.items.length > 0 && scanGap(repaired.scan) < scanGap(best.scan)) best = repaired;
    } catch (e) {
      // The first reading is still usable; the UI will flag the mismatch.
      console.warn("Re-check pass failed", e);
    }
  }
  return { scan: best.scan, model: first.model, passes, fixed: best.fixed };
}
