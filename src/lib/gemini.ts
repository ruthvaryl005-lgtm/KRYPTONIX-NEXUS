// One-off Gemini requests for the Architect and Insight screens.
const hits = new Map<string, { count: number; until: number }>();

export function allowed(id: string) {
  const now = Date.now();
  const v = hits.get(id);
  if (!v || v.until <= now) {
    hits.set(id, { count: 1, until: now + 60000 });
    return true;
  }
  return ++v.count <= 8;
}

export async function askGemini(system: string, prompt: string, file?: { mimeType: string; data: string }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: "AI is not configured on the server." };
  const models = [process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", process.env.GEMINI_FALLBACK_MODEL]
    .map((m) => m?.replace(/^models\//, ""))
    .filter((m): m is string => Boolean(m && /^[a-zA-Z0-9._-]+$/.test(m)));
  try {
    for (const model of new Set(models)) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [...(file ? [{ inlineData: file }] : []), { text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
        }),
        signal: AbortSignal.timeout(60000),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        const parts: { text?: string }[] = data?.candidates?.[0]?.content?.parts ?? [];
        const reply = parts.map((p) => p.text || "").join("");
        return reply ? { reply } : { error: "AI returned no response. Please try again." };
      }
      console.error("Gemini request failed", model, res.status);
      if (res.status === 429) return { error: "AI is busy. Please try again shortly." };
      if (![404, 503].includes(res.status)) break;
    }
  } catch {
    console.error("Gemini request failed");
  }
  return { error: "AI service is temporarily unavailable." };
}
