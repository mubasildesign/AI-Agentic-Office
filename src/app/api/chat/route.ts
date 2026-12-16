import { agentSystemPrompt } from "@/lib/agent-chat";
import { complete, type ChatTurn, type KeySet } from "@/lib/complete";
import type { AgentSpec, CompanySpec } from "@/lib/studio-types";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { agent?: AgentSpec; company?: Pick<CompanySpec, "name" | "skills" | "tools">; messages?: ChatTurn[]; keys?: KeySet } | null;
  const agent = body?.agent;
  const company = body?.company;
  const messages = (body?.messages ?? []).filter((turn) => turn && (turn.role === "user" || turn.role === "assistant") && typeof turn.content === "string" && turn.content.trim()).slice(-20);
  if (!agent?.model || !company?.name || !messages.length || messages.at(-1)?.role !== "user") {
    return Response.json({ error: "Agent, company, and a user message are required" }, { status: 400 });
  }
  try {
    const result = await complete({
      provider: agent.model.provider,
      model: agent.model.model,
      system: agentSystemPrompt(agent, company),
      user: messages.at(-1)!.content,
      messages,
      maxTokens: agent.model.maxTokens,
      temperature: agent.model.temperature,
      keys: body?.keys,
    });
    return Response.json({ text: result.text, model: result.model, tokens: result.tokens });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The reply failed" });
  }
}
