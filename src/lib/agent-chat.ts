import type { ChatTurn } from "./complete";
import type { AgentSpec, CompanySpec } from "./studio-types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  agentId?: string;
}

export interface ChatThread {
  id: string;
  companyId: string;
  agentId: string;
  /** More than one id means a group chat. Direct chats leave this empty. */
  agentIds?: string[];
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  needsKey?: boolean;
  model?: string;
  tokens?: number;
}

export function groupTitle(titles: string[]) {
  if (titles.length <= 3) return titles.join(", ");
  return `${titles.slice(0, 2).join(", ")} +${titles.length - 2}`;
}

/** Colleagues' replies stay in the transcript, labeled, so each agent only speaks as themselves. */
export function groupTurns(agentId: string, messages: ChatMessage[], names: Record<string, string>, limit = 20): ChatTurn[] {
  return messages
    .filter((message) => message.content.trim())
    .slice(-limit)
    .map((message) => {
      if (message.role === "user" || !message.agentId || message.agentId === agentId) return { role: message.role, content: message.content };
      return { role: "user" as const, content: `${names[message.agentId] ?? "Colleague"}: ${message.content}` };
    });
}

export function threadTitle(messages: ChatMessage[]) {
  const line = messages.find((message) => message.role === "user")?.content.trim().split("\n")[0] ?? "";
  if (!line) return "New chat";
  return line.length > 42 ? `${line.slice(0, 41)}…` : line;
}

/** Role, guardrails, and skills only. Keys never belong in this prompt. */
export function agentSystemPrompt(agent: AgentSpec, company: Pick<CompanySpec, "name" | "skills" | "tools">) {
  const skills = company.skills.filter((skill) => agent.skillIds.includes(skill.id));
  const tools = company.tools.filter((tool) => agent.toolIds.includes(tool.id) && tool.enabled);
  return [
    `You are ${agent.title}, ${agent.name}, at ${company.name}.`,
    `Objective: ${agent.objective}`,
    agent.instructions,
    agent.guardrails.length ? `Guardrails:\n- ${agent.guardrails.join("\n- ")}` : "",
    skills.length ? `Skills:\n${skills.map((skill) => `### ${skill.name}\nWhen: ${skill.trigger}\nSteps:\n- ${skill.workflow.join("\n- ")}`).join("\n\n")}` : "",
    tools.length ? `Tools you may talk about, and must not claim to have called unless a result is already in the conversation:\n- ${tools.map((tool) => tool.name).join("\n- ")}` : "",
    "Answer the person directly and do the work in the reply. Label assumptions. Never invent customers, quotes, metrics, or tool results. Never include secrets.",
  ].filter(Boolean).join("\n\n");
}

export function recentTurns(messages: ChatMessage[], limit = 20): ChatTurn[] {
  return messages
    .filter((message) => message.content.trim() && (message.role === "user" || message.role === "assistant"))
    .slice(-limit)
    .map((message) => ({ role: message.role, content: message.content }));
}
