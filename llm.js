// Google Gemini API, generateContent over REST, no SDK.
// Docs: https://aistudio.google.com/api-reference/generate-content  (models: https://aistudio.google.com/docs/models)

const base = () => (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
const model = () => process.env.GEMINI_MODEL || 'gemini-3.6-flash';

export const info = () => ({ provider: 'gemini', model: model() });

// Gemini calls the assistant "model", and wants { parts: [{ text }] } instead of a plain string.
const toContents = (messages) => messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

export async function chat(messages, opts = {}) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
  const body = { contents: toContents(messages), generationConfig: { maxOutputTokens: Number(opts.max_tokens || process.env.MAX_TOKENS || 1024) } };
  if (process.env.SYSTEM_PROMPT) body.systemInstruction = { parts: [{ text: process.env.SYSTEM_PROMPT }] };
  if (process.env.LLM_TEMPERATURE) body.generationConfig.temperature = Number(process.env.LLM_TEMPERATURE);
  if (opts.json) body.generationConfig.responseMimeType = 'application/json';

  const res = await fetch(`${base()}/models/${encodeURIComponent(model())}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
  const raw = await res.text();
  let data = null;
  try { data = JSON.parse(raw); } catch { /* not JSON */ }
  if (!res.ok) throw Object.assign(new Error(`Gemini ${res.status}: ${(data && data.error && data.error.message) || raw.slice(0, 300)}`), { status: res.status, upstream: true });

  // A blocked prompt has no candidates at all; a blocked or cut answer has a finishReason other than STOP.
  const cand = data.candidates && data.candidates[0];
  if (!cand) throw Object.assign(new Error(`Gemini returned no answer (${(data.promptFeedback && data.promptFeedback.blockReason) || 'unknown reason'})`), { upstream: true });
  const text = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
  return { text, model: data.modelVersion || model(), finish_reason: cand.finishReason, usage: data.usageMetadata };
}

export const stream = null; // this example answers in one piece; streamGenerateContent is the streaming twin
