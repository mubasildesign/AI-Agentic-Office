"use client";

import { CaretDown, CheckCircle, CloudArrowUp, Cube, DownloadSimple, Graph, Robot, WarningCircle, X } from "@phosphor-icons/react";
import { PageHeader, Tag } from "./ui";
import { useStudio } from "@/lib/studio-store";
import { compatibility, deploymentProfile, exportPackage } from "@/lib/exporter";
import type { DeploymentProfile, HostTarget } from "@/lib/studio-types";

const targets: HostTarget[] = ["agentpack", "codex", "claude", "docker"];

const copy: Record<HostTarget, { name: string; use: string }> = {
  agentpack: { name: "AgentPack", use: "The lossless file of this company. Import it back here, or keep it as the source of truth." },
  codex: { name: "Codex", use: "A Codex project. Open the folder in Codex and the agents are there." },
  claude: { name: "Claude Code", use: "A plugin for Claude Code. Open it where you already work." },
  docker: { name: "Your own runner", use: "A container you host. Missions run on that machine. Keys stay in its environment, not in the file." },
};

function Mark({ target }: { target: HostTarget }) {
  if (target === "docker") return <Cube />;
  if (target === "agentpack") return <Graph />;
  if (target === "claude") return <Robot />;
  return <CloudArrowUp />;
}

export function DeploymentsView() {
  const { state, dispatch } = useStudio();

  function save(profile: DeploymentProfile, patch: Partial<DeploymentProfile>) {
    dispatch({ type: "deployment.update", deployment: { ...profile, ...patch } });
  }

  return (
    <section className="operations-page">
      <PageHeader title="Deployments" />
      <div className="stack">
        {targets.map((target) => {
          const profile = deploymentProfile(state.company, target);
          const report = compatibility(state.company, target);
          const scopeChoices: Array<DeploymentProfile["scope"]> = target === "docker" ? ["container"] : target === "agentpack" ? ["project"] : ["project", "user"];
          return (
            <article className="settings-card deploy-card" key={target}>
              <header>
                <span className="deployment-icon"><Mark target={target} /></span>
                <div><h2>{copy[target].name}</h2><p>{copy[target].use}</p></div>
                <button className="button primary" onClick={() => void exportPackage(state.company, target)}><DownloadSimple /> Export</button>
              </header>
              <div className="deploy-options">
                {scopeChoices.length > 1 ? (
                  <label>Install as
                    <select aria-label={`${copy[target].name} install scope`} value={profile.scope} onChange={(event) => save(profile, { scope: event.target.value as DeploymentProfile["scope"] })}>
                      <option value="project">This project</option>
                      <option value="user">This user</option>
                    </select>
                  </label>
                ) : <Tag tone="neutral" dot={false}>{profile.scope === "container" ? "Runs as a container" : "One project file"}</Tag>}
                <button className={`choice-chip${profile.includeTools ? " on" : ""}`} aria-pressed={profile.includeTools} onClick={() => save(profile, { includeTools: !profile.includeTools })}>Include tools</button>
                <button className={`choice-chip${profile.includeEvaluations ? " on" : ""}`} aria-pressed={profile.includeEvaluations} onClick={() => save(profile, { includeEvaluations: !profile.includeEvaluations })}>Include evals</button>
              </div>
              <div className="deployment-counts">
                <Tag tone="success">{report.supported.length} carried over</Tag>
                {report.degraded.length > 0 && <Tag tone="warning">{report.degraded.length} changed</Tag>}
                {report.unsupported.length > 0 && <Tag tone="critical">{report.unsupported.length} dropped</Tag>}
              </div>
              {(report.degraded.length > 0 || report.unsupported.length > 0) && (
                <ul className="compat-list">
                  {report.degraded.map((item) => <li key={item} className="warn"><WarningCircle />{item}</li>)}
                  {report.unsupported.map((item) => <li key={item} className="bad"><X />{item}</li>)}
                </ul>
              )}
              <details className="compat-more">
                <summary>What carries over <CaretDown /></summary>
                <ul className="compat-list">
                  {report.supported.map((item) => <li key={item} className="good"><CheckCircle />{item}</li>)}
                </ul>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
