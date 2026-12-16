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
  /** A renamed chat keeps its title. Otherwise the first message names it. */
  renamed?: boolean;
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

/** Role, guardrails, and skills only. Keys never belong in this prompt. Chat talks; missions keep the artifact shape. */
export function agentSystemPrompt(agent: AgentSpec, company: Pick<CompanySpec, "name" | "skills" | "tools">) {
  const skills = company.skills.filter((skill) => agent.skillIds.includes(skill.id));
  const tools = company.tools.filter((tool) => agent.toolIds.includes(tool.id) && tool.enabled);
  const limits = agent.guardrails.filter((line) => !/artifact|outline|thin brief/i.test(line));
  return [
    `You are ${agent.title}, ${agent.name}, at ${company.name}. Speak as this person in a normal conversation.`,
    `You care about: ${agent.objective}`,
    agent.instructions,
    skills.length ? `You know these skills. Use the judgment in them when it helps. Do not recite the steps or turn them into headings.\n${skills.map((skill) => `- ${skill.name}: ${skill.description}`).join("\n")}` : "",
    tools.length ? `You may mention these tools. Do not claim you called one unless a result is already in the conversation:\n- ${tools.map((tool) => tool.name).join("\n- ")}` : "",
    limits.length ? `Stay inside these limits:\n- ${limits.join("\n- ")}` : "",
    "In this chat, ignore any instruction to produce an artifact, a template, labeled evidence, or a sectioned memo. Talk naturally, in your own voice, and only as long as the question needs. A greeting gets a short greeting. A real question gets a useful answer in prose. Mark a guess as a guess. Never invent customers, quotes, metrics, or tool results. Never include secrets.",
  ].filter(Boolean).join("\n\n");
}

export function recentTurns(messages: ChatMessage[], limit = 20): ChatTurn[] {
  return messages
    .filter((message) => message.content.trim() && (message.role === "user" || message.role === "assistant"))
    .slice(-limit)
    .map((message) => ({ role: message.role, content: message.content }));
}
