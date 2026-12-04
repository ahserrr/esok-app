// Shared call to ILMU's Anthropic-compatible Messages API.
// Files starting with "_" are not exposed as routes by Vercel.

export type IlmuResult = { ok: true; text: string; ms: number } | { ok: false; reason: string; ms: number };

const URL = "https://api.ilmu.ai/anthropic/v1/messages";
const MODEL = "ilmu-glm-5.3-flash";

export async function callIlmu(opts: {
  key: string;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  // GLM can spend tokens on a "thinking" block before the reply text, so leave room.
  maxTokens?: number;
  timeoutMs?: number;
  tag: string;
}): Promise<IlmuResult> {
  const started = Date.now();
  const deadline = started + (opts.timeoutMs ?? 20000);
  let reason = "unknown";

  // One retry for rate limits, server errors and empty replies, if time allows.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 2000) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), left);
    try {
      const r = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": opts.key, "anthropic-version": "2023-06-01" },
        signal: controller.signal,
        body: JSON.stringify({ model: MODEL, max_tokens: opts.maxTokens ?? 1024, system: opts.system, messages: opts.messages }),
      });
      if (!r.ok) {
        const body = (await r.text().catch(() => "")).slice(0, 200);
        reason = `status ${r.status}`;
        console.error(`[${opts.tag}] ILMU ${reason} (attempt ${attempt}): ${body}`);
        if (r.status === 429 || r.status >= 500) continue;
        break;
      }
      const data = await r.json();
      const text: string | undefined = data?.content?.find((c: { type: string; text?: string }) => c.type === "text" && c.text?.trim())?.text;
      if (text) return { ok: true, text: text.trim(), ms: Date.now() - started };
      reason = `no text (stop_reason ${data?.stop_reason ?? "?"}, blocks ${(data?.content ?? []).map((c: { type: string }) => c.type).join("+") || "none"})`;
      console.error(`[${opts.tag}] ILMU ${reason} (attempt ${attempt})`);
    } catch (e) {
      reason = controller.signal.aborted ? `timeout after ${Date.now() - started}ms` : `fetch failed: ${(e as Error).message}`;
      console.error(`[${opts.tag}] ILMU ${reason} (attempt ${attempt})`);
      if (controller.signal.aborted) break;
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason, ms: Date.now() - started };
}
