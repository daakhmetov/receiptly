import { scanReceipt, ScanError } from "@/lib/groq";

export const maxDuration = 60;

// Vercel functions accept bodies up to 4.5 MB; the client sends a ~0.5 MB JPEG.
const MAX_CHARS = 4 * 1024 * 1024;
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,/;

// Best-effort per-IP limit so a public demo can't burn through the free Groq quota.
// (In-memory, so it's per server instance. Good enough for a hobby deployment.)
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = Number(process.env.SCAN_LIMIT_PER_10_MIN ?? 15);
const hits = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

/** Lets the UI know whether live AI scanning is available on this deployment. */
export function GET() {
  return Response.json({ ai: Boolean(process.env.GROQ_API_KEY) });
}

export async function POST(request: Request) {
  if (!process.env.GROQ_API_KEY) {
    return Response.json({ error: "AI scanning isn't configured on this server.", code: "NO_KEY" }, { status: 503 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) {
    return Response.json({ error: "Too many scans in a short time. Try again in a few minutes." }, { status: 429 });
  }

  let image: unknown;
  try {
    ({ image } = await request.json());
  } catch {
    return Response.json({ error: "Expected JSON with an image." }, { status: 400 });
  }
  if (typeof image !== "string" || !DATA_URL.test(image)) {
    return Response.json({ error: "Send the photo as a JPEG, PNG or WebP data URL." }, { status: 415 });
  }
  if (image.length > MAX_CHARS) {
    return Response.json({ error: "The photo is larger than 4 MB." }, { status: 413 });
  }

  try {
    const { scan, model, passes, fixed } = await scanReceipt(image);
    if (!scan.isReceipt || scan.items.length === 0) {
      return Response.json(
        { error: "That doesn't look like a receipt, or no items could be read. Try a sharper, well-lit photo." },
        { status: 422 },
      );
    }
    return Response.json({ scan, model, passes, fixed });
  } catch (err) {
    if (err instanceof ScanError) return Response.json({ error: err.message }, { status: err.status });
    console.error(err);
    return Response.json({ error: "Something went wrong while reading the receipt." }, { status: 500 });
  }
}
