import type { VercelRequest, VercelResponse } from "@vercel/node";

const VOICES = new Set(["coral", "sage", "nova", "echo", "onyx", "alloy", "shimmer"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }

  const text = typeof req.body?.text === "string" ? req.body.text.slice(0, 700) : "";
  const voice = VOICES.has(req.body?.voice) ? req.body.voice : "coral";
  if (!text) {
    res.status(400).json({ error: "missing text" });
    return;
  }

  const key = process.env.ILMU_API_KEY;
  if (!key) {
    res.status(503).json({ error: "not configured" });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch("https://api.ilmu.ai/v1/audio/speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "ilmu-tts-v2.1",
        input: text,
        voice,
        response_format: "mp3",
      }),
    });
    if (!r.ok) throw new Error("tts status " + r.status);
    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(audio);
  } catch {
    res.status(502).json({ error: "tts unavailable" });
  } finally {
    clearTimeout(timer);
  }
}
