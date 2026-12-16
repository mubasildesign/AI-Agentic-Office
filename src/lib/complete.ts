import type { ProviderId } from "./provider-keys";
import { completeWithFallback, ProviderError } from "./models";

export type KeySet = Partial<Record<ProviderId, string>>;

export function envKey(provider: ProviderId): string | undefined {
  const value = provider === "gemini"
    ? process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
    : provider === "openai" ? process.env.OPENAI_API_KEY : process.env.ANTHROPIC_API_KEY;
  return value?.trim() || undefined;
}

export function resolveKey(provider: ProviderId, client: KeySet = {}): string | undefined {
  return client[provider]?.trim() || envKey(provider);
}

export function hostProviders() {
  return { gemini: Boolean(envKey("gemini")), anthropic: Boolean(envKey("anthropic")), openai: Boolean(envKey("openai")) };
}

export async function complete(input: { provider: ProviderId; model: string; system: string; user: string; maxTokens: number; temperature: number; keys?: KeySet }): Promise<{ text: string; tokens: number; model: string }> {
  const key = resolveKey(input.provider, input.keys);
  if (!key) throw new Error(`No ${input.provider} API key. Add one in Settings, or set it on the server for the demo.`);
  const maxTokens = Math.min(Math.max(256, input.maxTokens), 4096);
  return completeWithFallback(input.provider, input.model, key, (model) => {
    if (input.provider === "gemini") return gemini(model, input.system, input.user, maxTokens, input.temperature, key);
    if (input.provider === "openai") return openai(model, input.system, input.user, maxTokens, input.temperature, key);
    return anthropic(model, input.system, input.user, maxTokens, key);
  });
}

async function gemini(model: string, system: string, user: string, maxTokens: number, temperature: number, key: string) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    }),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ProviderError(data?.error?.message ?? `Gemini request failed (${response.status})`, response.status);
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((part: { text?: string }) => part.text ?? "").join("\n").trim();
  if (!text) throw new Error("Gemini returned an empty response");
  const tokens = (data.usageMetadata?.totalTokenCount as number | undefined) ?? 0;
  return { text, tokens };
}

async function openai(model: string, system: string, user: string, maxTokens: number, temperature: number, key: string) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature, max_completion_tokens: maxTokens, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ProviderError(data?.error?.message ?? `OpenAI request failed (${response.status})`, response.status);
  const text = data.choices?.[0]?.message?.content?.trim?.() ?? "";
  if (!text) throw new Error("OpenAI returned an empty response");
  return { text, tokens: data.usage?.total_tokens ?? 0 };
}

async function anthropic(model: string, system: string, user: string, maxTokens: number, key: string) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] }),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ProviderError(data?.error?.message ?? `Anthropic request failed (${response.status})`, response.status);
  const text = (data.content ?? []).filter((block: { type?: string }) => block.type === "text").map((block: { text?: string }) => block.text ?? "").join("\n").trim();
  if (!text) throw new Error("Anthropic returned an empty response");
  return { text, tokens: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0) };
}
