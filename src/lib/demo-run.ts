import { randomUUID } from "node:crypto";
import { complete, type KeySet } from "./complete";
import { assignedAgentIds, type AgentSpec, type CompanySpec, type MissionSpec, type SkillSpec, type TraceEvent } from "./studio-types";

function event(missionId: string, partial: Omit<TraceEvent, "id" | "timestamp" | "missionId">): TraceEvent {
  return { id: randomUUID(), timestamp: new Date().toISOString(), missionId, ...partial };
}

function skillBlock(skills: SkillSpec[]) {
  return skills.map((skill) => `### ${skill.name}\nWhen: ${skill.trigger}\nSteps:\n- ${skill.workflow.join("\n- ")}\nDo not:\n- ${skill.boundaries.join("\n- ")}`).join("\n\n");
}

function agentBlock(agent: AgentSpec, company: CompanySpec) {
  const skills = company.skills.filter((skill) => agent.skillIds.includes(skill.id));
  return `## ${agent.title} (${agent.name})\n${agent.instructions}\n\nObjective: ${agent.objective}\n\nGuardrails:\n- ${agent.guardrails.join("\n- ")}\n\nSkills:\n${skillBlock(skills)}`;
}

/** One model call, so a hosted demo finishes on a free Gemini key. */
export async function runDemoMission(company: CompanySpec, mission: MissionSpec, keys: KeySet = {}): Promise<TraceEvent[]> {
  const team = mission.assigneeType === "team" ? company.teams.find((item) => item.id === mission.assigneeId) : null;
  const picked = assignedAgentIds(mission).map((id) => company.agents.find((agent) => agent.id === id)).filter((agent): agent is AgentSpec => Boolean(agent));
  const lead = team ? company.agents.find((agent) => agent.id === team.leadAgentId) : picked[0];
  const events: TraceEvent[] = [event(mission.id, { type: "mission.started", message: `Mission started: ${mission.title}` })];
  if (!lead) {
    events.push(event(mission.id, { type: "mission.failed", message: "Mission lead not found" }));
    return events;
  }
  const members = (team ? team.memberAgentIds.map((id) => company.agents.find((agent) => agent.id === id)).filter((agent): agent is AgentSpec => Boolean(agent)) : picked.slice(1)).slice(0, 4);
  events.push(event(mission.id, { type: "agent.started", agentId: lead.id, message: `${lead.title} is writing the deliverable` }));
  const brief = `Mission: ${mission.title}\nObjective: ${mission.objective}\nContext: ${mission.context || "No extra context was supplied. Label every assumption."}\nRequested artifacts: ${mission.artifacts.join(", ") || "A useful final artifact"}`;
  const system = `You are ${lead.title} at ${company.name}. Produce the finished artifact in markdown. Do the work. A thin brief is not a reason to refuse or to ask a question instead of delivering. Label assumptions. Never invent customers, quotes, metrics, or tool results. Never include secrets. If other roles are listed, write their contribution as a clearly labeled section that ${lead.title} then synthesizes. End with assumptions, risks, and next actions.`;
  const user = `${brief}\n\n${agentBlock(lead, company)}${members.length ? `\n\nOther roles to cover, each in its own section:\n\n${members.map((agent) => agentBlock(agent, company)).join("\n\n")}` : ""}`;
  try {
    const result = await complete({ provider: lead.model.provider, model: lead.model.model, system, user, maxTokens: Math.min(lead.model.maxTokens, 4096), temperature: lead.model.temperature, keys });
    events.push(event(mission.id, { type: "artifact.created", agentId: lead.id, message: "Final mission artifact created", payload: { name: `${mission.title}.md`, mimeType: "text/markdown", content: result.text, tokens: result.tokens } }));
    events.push(event(mission.id, { type: "mission.completed", agentId: lead.id, message: `Mission completed on ${result.model}`, payload: { tokens: result.tokens, model: result.model } }));
  } catch (reason) {
    events.push(event(mission.id, { type: "mission.failed", agentId: lead.id, message: reason instanceof Error ? reason.message : "Mission failed" }));
  }
  return events;
}
