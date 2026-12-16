import { resolveKey } from "@/lib/complete";
import { listModels, ProviderError } from "@/lib/models";
import type { ProviderId } from "@/lib/provider-keys";

const providers = new Set<ProviderId>(["gemini", "openai", "anthropic"]);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { provider?: ProviderId; key?: string } | null;
  const provider = body?.provider;
  if (!provider || !providers.has(provider)) return Response.json({ error: "Provider is required" }, { status: 400 });
  const key = resolveKey(provider, body.key ? { [provider]: body.key } : {});
  if (!key) return Response.json({ models: [] });
  try {
    return Response.json({ models: await listModels(provider, key) });
  } catch (error) {
    const message = error instanceof ProviderError ? error.message : "Could not list models";
    return Response.json({ models: [], error: message }, { status: 200 });
  }
}
