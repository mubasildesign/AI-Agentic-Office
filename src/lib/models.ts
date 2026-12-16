import type { ProviderId } from "./provider-keys";
import { providerModels } from "./provider-keys";

export class ProviderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function modelUnavailable(status: number, message: string) {
  return status === 404 || /not found|not supported|is not available|unknown model|invalid model|does not exist|no longer available/i.test(message);
}

function usable(provider: ProviderId, id: string) {
  const name = id.toLowerCase();
  if (provider === "gemini") return name.startsWith("gemini") && !/embed|imagen|veo|tts|aqa|robotics|computer-use|live/.test(name);
  if (provider === "openai") return /^(gpt-|o\d|chatgpt)/.test(name) && !/audio|realtime|transcribe|image|tts|search|instruct|moderation/.test(name);
  return name.startsWith("claude");
}

/** Preferred model first, then the rest of what this key's API listed. */
export function rankModels(provider: ProviderId, ids: string[]) {
  const preferred = providerModels[provider];
  const unique = [...new Set(ids.map((id) => id.replace(/^models\//, "").trim()).filter((id) => usable(provider, id)))];
  const score = (id: string) => {
    if (id === preferred) return 0;
    if (provider === "gemini" && id.includes("flash") && !id.includes("lite")) return 1;
    if (provider === "gemini" && id.includes("flash")) return 2;
    return 3;
  };
  return unique.sort((a, b) => score(a) - score(b) || b.localeCompare(a));
}

export async function listModels(provider: ProviderId, key: string): Promise<string[]> {
  if (provider === "gemini") {
    const ids: string[] = [];
    let pageToken = "";
    for (let page = 0; page < 5; page += 1) {
      const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
      url.searchParams.set("pageSize", "100");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const response = await fetch(url, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(15000) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new ProviderError(data?.error?.message ?? "Could not list Gemini models", response.status);
      ids.push(...(data.models ?? []).filter((model: { supportedGenerationMethods?: string[] }) => (model.supportedGenerationMethods ?? []).includes("generateContent")).map((model: { name?: string }) => model.name ?? ""));
      pageToken = data.nextPageToken ?? "";
      if (!pageToken) break;
    }
    return rankModels(provider, ids);
  }
  if (provider === "openai") {
    const response = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ProviderError(data?.error?.message ?? "Could not list OpenAI models", response.status);
    return rankModels(provider, (data.data ?? []).map((model: { id?: string }) => model.id ?? ""));
  }
  const response = await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ProviderError(data?.error?.message ?? "Could not list Anthropic models", response.status);
  return rankModels(provider, (data.data ?? []).map((model: { id?: string }) => model.id ?? ""));
}

/** Try the requested model, then other models this key's API returned. */
export async function completeWithFallback<T extends object>(provider: ProviderId, model: string, key: string, run: (model: string) => Promise<T>): Promise<T & { model: string }> {
  const tried = new Set<string>();
  let queue = [model];
  let last = "The model request failed";
  while (tried.size < 4 && queue.length) {
    const current = queue.shift();
    if (!current || tried.has(current)) continue;
    tried.add(current);
    try {
      return { ...(await run(current)), model: current };
    } catch (error) {
      const status = error instanceof ProviderError ? error.status : 0;
      const message = error instanceof Error ? error.message : last;
      last = message;
      if (!modelUnavailable(status, message)) throw error;
      if (!queue.length) queue = (await listModels(provider, key).catch(() => [])).filter((id) => !tried.has(id));
    }
  }
  throw new Error(last);
}
