"use client";

import { useState } from "react";
import { PageHeader } from "./ui";
import { ToolLogo } from "./tool-logo";
import { useStudio } from "@/lib/studio-store";
import { departmentNames } from "@/lib/seed";
import type { DepartmentId, TeamSpec, ToolProfile } from "@/lib/studio-types";

const approvals: Array<[ToolProfile["approval"], string]> = [["never", "Never ask"], ["writes", "Before writes"], ["always", "Always ask"]];
const departments: DepartmentId[] = ["executive", "product", "engineering", "revenue", "operations"];
const gates = ["external writes", "spend", "deployment", "production deployment", "customer messaging"];

function CommitInput({ value, ariaLabel, onCommit }: { value: string; ariaLabel: string; onCommit: (value: string) => void }) {
  const [source, setSource] = useState(value);
  const [draft, setDraft] = useState(value);
  if (value !== source) { setSource(value); setDraft(value); }
  return <input aria-label={ariaLabel} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} />;
}

function connectionPatch(value: string): Partial<ToolProfile> {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return { url: trimmed, command: "" };
  return { command: trimmed, url: "" };
}

export function ToolsView() {
  const { state, dispatch } = useStudio();
  const agents = state.company.agents;

  function patchTool(id: string, patch: Partial<ToolProfile>) {
    dispatch({ type: "tool.update", id, patch });
  }

  function toggleAccess(agentId: string, toolId: string) {
    const agent = agents.find((item) => item.id === agentId);
    if (!agent) return;
    const toolIds = agent.toolIds.includes(toolId) ? agent.toolIds.filter((id) => id !== toolId) : [...agent.toolIds, toolId];
    dispatch({ type: "agent.update", id: agentId, patch: { toolIds } });
  }

  function toggleGate(team: TeamSpec, gate: string) {
    const has = team.approvalPolicy.requiredFor.includes(gate);
    const requiredFor = has ? team.approvalPolicy.requiredFor.filter((item) => item !== gate) : [...team.approvalPolicy.requiredFor, gate];
    dispatch({ type: "team.update", id: team.id, patch: { approvalPolicy: { ...team.approvalPolicy, requiredFor } } });
  }

  return (
    <section className="operations-page">
      <PageHeader title="Tools and permissions" count={state.company.tools.length} />

      <div className="settings-block">
        <h2>Tools</h2>
        {state.company.tools.length === 0 && <p className="panel-empty">No tools declared</p>}
        <div className="stack">
          {state.company.tools.map((tool) => {
            const users = agents.filter((agent) => agent.toolIds.includes(tool.id)).length;
            return (
              <article className="settings-card" key={tool.id}>
                <div className="settings-row">
                  <div className="table-person"><ToolLogo id={tool.id} name={tool.name} /><div><b>{tool.name}</b><span>{users} {users === 1 ? "agent" : "agents"}</span></div></div>
                  <div className="settings-control">
                    <div className="segment" role="radiogroup" aria-label={`${tool.name} status`}>
                      <button className={tool.enabled ? "active" : ""} role="radio" aria-checked={tool.enabled} onClick={() => patchTool(tool.id, { enabled: true })}>On</button>
                      <button className={!tool.enabled ? "active" : ""} role="radio" aria-checked={!tool.enabled} onClick={() => patchTool(tool.id, { enabled: false })}>Off</button>
                    </div>
                  </div>
                </div>
                <div className="settings-row">
                  <b>Ask a person</b>
                  <div className="settings-control">
                    <div className="segment" role="radiogroup" aria-label={`${tool.name} approval`}>
                      {approvals.map(([id, label]) => (
                        <button key={id} className={tool.approval === id ? "active" : ""} role="radio" aria-checked={tool.approval === id} onClick={() => patchTool(tool.id, { approval: id })}>{label}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="settings-row">
                  <div><b>Connection</b><span>{tool.url ? "MCP HTTP" : tool.command ? "MCP stdio" : "Not connected"}</span></div>
                  <div className="settings-control">
                    <CommitInput ariaLabel={`${tool.name} connection`} value={tool.command || tool.url || ""} onCommit={(value) => patchTool(tool.id, connectionPatch(value))} />
                  </div>
                </div>
                <div className="settings-row">
                  <b>Can do</b>
                  <div className="settings-control">
                    <CommitInput ariaLabel={`${tool.name} capabilities`} value={tool.capabilities.join(", ")} onCommit={(value) => patchTool(tool.id, { capabilities: value.split(",").map((item) => item.trim()).filter(Boolean) })} />
                  </div>
                </div>
                <div className="settings-row top">
                  <b>Who can use it</b>
                  <div className="tool-people">
                    {departments.filter((department) => agents.some((agent) => agent.department === department)).map((department) => (
                      <div key={department}>
                        <h3>{departmentNames[department]}</h3>
                        <div className="chip-row">
                          {agents.filter((agent) => agent.department === department).map((agent) => {
                            const on = agent.toolIds.includes(tool.id);
                            return <button key={agent.id} className={`choice-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggleAccess(agent.id, tool.id)}>{agent.title}</button>;
                          })}
                        </div>
                      </div>
                    ))}
                    {agents.length === 0 && <span>No agents yet</span>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="settings-block">
        <h2>Permissions</h2>
        {state.company.teams.length === 0 && <p className="panel-empty">Add a team to decide what waits for a person</p>}
        <div className="stack">
          {state.company.teams.map((team) => {
            const options = [...new Set([...gates, ...team.approvalPolicy.requiredFor])];
            return (
              <article className="settings-card" key={team.id}>
                <div className="settings-row top">
                  <b>{team.name}</b>
                  <div className="chip-row">
                    {options.map((gate) => {
                      const on = team.approvalPolicy.requiredFor.includes(gate);
                      return <button key={gate} className={`choice-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggleGate(team, gate)}>{gate}</button>;
                    })}
                  </div>
                </div>
                <div className="settings-row">
                  <b>Wait up to</b>
                  <div className="settings-control">
                    <CommitInput ariaLabel={`${team.name} approval timeout in minutes`} value={String(team.approvalPolicy.timeoutMinutes)} onCommit={(value) => {
                      const timeoutMinutes = Math.max(1, Number(value) || team.approvalPolicy.timeoutMinutes);
                      dispatch({ type: "team.update", id: team.id, patch: { approvalPolicy: { ...team.approvalPolicy, timeoutMinutes } } });
                    }} />
                    <span className="settings-unit">minutes</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="settings-note">Credentials stay out of every export. A package only records that the tool exists and who may call it.</p>
      </div>
    </section>
  );
}
