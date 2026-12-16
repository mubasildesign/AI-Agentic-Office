"use client";

import { ArrowUUpLeft, ArrowUUpRight, Buildings, CaretDown, ChatCircle, CheckCircle, CloudArrowUp, Cube, DownloadSimple, FileArrowUp, Gear, Graph, MagnifyingGlass, Play, Plus, Pulse, Robot, SidebarSimple, SquaresFour, Users, WarningCircle, Wrench, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChatView } from "./chat-view";
import { CommandPalette, type PaletteCommand } from "./command-palette";
import { Inspector } from "./inspector";
import { OfficeView } from "./office-view";
import { Onboarding } from "./onboarding";
import { OperationsView } from "./operations-view";
import { SettingsView } from "./settings-view";
import { ToolsView } from "./tools-view";
import { DeploymentsView } from "./deployments-view";
import { PageHeader, Tag } from "./ui";
import { useAvatarGaze } from "./use-avatar-gaze";
import { StudioProvider, useStudio, type Section } from "@/lib/studio-store";
import { compatibility, exportPackage, importPackage, type PackScope } from "@/lib/exporter";
import { listCompanies, switchCompany } from "@/lib/db";
import { loadKeys } from "@/lib/provider-keys";
import { blankAgent } from "@/lib/seed";
import { freeDeskIn } from "@/lib/office-layout";
import { validateCompany } from "@/lib/schema";
import type { HostTarget, MissionSpec, TraceEvent } from "@/lib/studio-types";

type NavItem = { id: Section | "office"; label: string; icon: typeof SquaresFour };
const navGroups: Array<{ label?: string; items: NavItem[] }> = [
  { items: [{ id: "overview", label: "Company", icon: SquaresFour }, { id: "office", label: "2D office", icon: Buildings }] },
  { label: "Work", items: [{ id: "missions", label: "Missions", icon: Play }, { id: "chat", label: "Chat", icon: ChatCircle }, { id: "agents", label: "Agents", icon: Robot }, { id: "teams", label: "Teams", icon: Users }] },
  { label: "Manage", items: [{ id: "tools", label: "Tools", icon: Wrench }, { id: "deployments", label: "Deployments", icon: CloudArrowUp }, { id: "activity", label: "Activity", icon: Pulse }, { id: "settings", label: "Settings", icon: Gear }] },
];

const targetName: Record<HostTarget, string> = { agentpack: "Canonical AgentPack", codex: "Codex project", claude: "Claude Code plugin", docker: "Self-hosted runner" };

export function StudioApp() { return <StudioProvider><StudioRoot /></StudioProvider>; }

function StudioRoot() {
  const { state } = useStudio();
  if (!state.ready) return <div className="studio-loading"><span /> Loading</div>;
  if (!state.company.id) return <Onboarding />;
  return <StudioShell />;
}

function StudioShell() {
  const { state, dispatch } = useStudio();
  const [missionOpen, setMissionOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("ai-office-nav") === "collapsed");
  useEffect(() => { localStorage.setItem("ai-office-nav", collapsed ? "collapsed" : "open"); }, [collapsed]);
  const importRef = useRef<HTMLInputElement>(null);

  useAvatarGaze();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable]");
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") { event.preventDefault(); setPaletteOpen((value) => !value); return; }
      if (mod && event.key.toLowerCase() === "z" && !typing) { event.preventDefault(); dispatch({ type: event.shiftKey ? "redo" : "undo" }); return; }
      if (mod && event.key.toLowerCase() === "y" && !typing) { event.preventDefault(); dispatch({ type: "redo" }); return; }
      if (event.key === "[" && !typing && !mod) { setCollapsed((value) => !value); return; }
      if (event.key === "Escape" && !typing && state.selection) dispatch({ type: "select", selection: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, state.selection]);
  useEffect(() => { if (!state.notice) return; const timer = window.setTimeout(() => dispatch({ type: "notice" }), 5000); return () => window.clearTimeout(timer); }, [state.notice, dispatch]);
  useEffect(() => { window.scrollTo(0, 0); }, [state.section, state.view]);

  const runMission = useCallback(async (mission: MissionSpec) => {
    dispatch({ type: "mission.status", id: mission.id, status: "queued" });
    try {
      const response = await fetch("/api/missions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: state.company, mission, keys: loadKeys() }) });
      const body = await response.json().catch(() => ({}));
      const events = (body.events ?? []) as TraceEvent[];
      if (!response.ok || events.length === 0) throw new Error(body.error ?? "Mission could not start");
      events.forEach((event) => dispatch({ type: "trace.add", event }));
      const failed = events.at(-1)?.type === "mission.failed";
      if (failed) {
        dispatch({ type: "notice", notice: events.at(-1)?.message ?? "Mission failed" });
        if (/API key/.test(events.at(-1)?.message ?? "")) dispatch({ type: "section", section: "settings" });
      }
    } catch (reason) {
      dispatch({ type: "mission.status", id: mission.id, status: "failed" });
      dispatch({ type: "notice", notice: reason instanceof Error ? reason.message : "Mission could not start" });
    }
  }, [dispatch, state.company]);

  const addAgent = useCallback(() => {
    const department = "operations";
    const seat = freeDeskIn(department, state.company.agents.map((agent) => agent.seat));
    dispatch({ type: "agent.add", agent: blankAgent(state.company, department, seat) });
  }, [dispatch, state.company]);

  async function importFile(file: File) {
    try {
      const result = await importPackage(file, state.company);
      dispatch({ type: "company.replace", company: result.company, notice: `${result.summary} Undo is available.` });
    } catch (reason) {
      dispatch({ type: "notice", notice: reason instanceof Error ? reason.message : "Import failed" });
    }
  }

  const paletteCommands = useMemo<PaletteCommand[]>(() => [
    { id: "new-mission", label: "New mission", group: "Create", run: () => setMissionOpen(true) },
    { id: "new-agent", label: "New agent", group: "Create", run: addAgent },
    { id: "import", label: "Import .agentpack", group: "Create", run: () => importRef.current?.click() },
    ...(["agentpack", "codex", "claude", "docker"] as HostTarget[]).map((target) => ({ id: `export-${target}`, label: `Export company: ${targetName[target]}`, group: "Export", run: () => void exportPackage(state.company, target) })),
  ], [addAgent, state.company]);

  const issues = useMemo(() => validateCompany(state.company), [state.company]);

  return (
    <div className={`studio-shell ${state.selection ? "with-inspector" : ""} ${drawer ? "drawer-open" : ""} ${collapsed ? "nav-collapsed" : ""}`}>
      <header className="shell-bar">
        <button className="icon-button drawer-toggle" aria-label="Open navigation" onClick={() => setDrawer(!drawer)}><SquaresFour /></button>
        <CompanySwitcher onImport={() => importRef.current?.click()} />
        <button className="command-button" onClick={() => setPaletteOpen(true)}><MagnifyingGlass /><span>Search</span><kbd>⌘K</kbd></button>
        <div className="top-actions">
          <button className="icon-button" title="Undo (⌘Z)" aria-label="Undo" disabled={!state.past.length} onClick={() => dispatch({ type: "undo" })}><ArrowUUpLeft /></button>
          <button className="icon-button" title="Redo (⇧⌘Z)" aria-label="Redo" disabled={!state.future.length} onClick={() => dispatch({ type: "redo" })}><ArrowUUpRight /></button>
          <ExportMenu />
        </div>
      </header>
      <div className="shell-body">
        <aside className="sidebar">
          <button className="nav-new" data-tip="New mission" aria-label="New mission" onClick={() => { setMissionOpen(true); setDrawer(false); }}><Plus /><span className="nav-label">New mission</span></button>
          <nav aria-label="Studio navigation">
            {navGroups.map((group, index) => (
              <div className="nav-group" key={index}>
                {group.label && <h3>{group.label}</h3>}
                {group.items.map((item) => {
                  const active = item.id === "office" ? state.view === "office" : state.view === "operations" && state.section === item.id;
                  const errorCount = issues.filter((issue) => issue.level === "error").length;
                  return (
                    <button key={item.id} className={active ? "active" : ""} data-tip={item.label} aria-label={item.label} aria-current={active ? "page" : undefined} onClick={() => { dispatch(item.id === "office" ? { type: "view", view: "office" } : { type: "section", section: item.id }); setDrawer(false); }}>
                      <item.icon /><span className="nav-label">{item.label}</span>
                      {item.id === "agents" && <em>{state.company.agents.length}</em>}
                      {item.id === "activity" && errorCount > 0 && <em className="alert">{errorCount}</em>}
                    </button>
                  );
                })}
              </div>
            ))}
            {state.company.teams.length > 0 && (
              <div className="nav-group nav-teams">
                <h3>Teams</h3>
                {state.company.teams.map((team) => (
                  <button key={team.id} className={state.selection?.kind === "team" && state.selection.id === team.id ? "active" : ""} onClick={() => { dispatch({ type: "select", selection: { kind: "team", id: team.id } }); setDrawer(false); }}>
                    <span className="team-dot">{team.name.charAt(0).toUpperCase()}</span><span className="nav-label">{team.name}</span>
                  </button>
                ))}
              </div>
            )}
          </nav>
          <button className="nav-toggle" data-tip="Expand" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>
            <SidebarSimple /><span className="nav-label">Collapse</span><kbd className="nav-label">[</kbd>
          </button>
        </aside>
        <main className="studio-main">
          <div className="work-area" id="workspace">
            {state.view === "office"
              ? <OfficeView onNewMission={() => setMissionOpen(true)} onRunMission={runMission} />
              : state.section === "chat" ? <ChatView />
                : state.section === "tools" ? <ToolsView />
                : state.section === "deployments" ? <DeploymentsView />
                  : state.section === "activity" ? <ActivityView />
                    : state.section === "settings" ? <SettingsView />
                    : <OperationsView onNewMission={() => setMissionOpen(true)} onAddAgent={addAgent} onRunMission={runMission} />}
          </div>
        </main>
        <Inspector onRunMission={runMission} />
      </div>
      {drawer && <button className="drawer-scrim" aria-label="Close navigation" onClick={() => setDrawer(false)} />}
      <MissionDialog key={missionOpen ? "open" : "closed"} open={missionOpen} onOpenChange={setMissionOpen} onRun={runMission} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} extra={paletteCommands} />
      <input ref={importRef} type="file" accept=".zip,.agentpack" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ""; }} />
      {state.notice && <div className="toast" role="status"><CheckCircle /><span>{state.notice}</span><button aria-label="Dismiss" onClick={() => dispatch({ type: "notice" })}><X /></button></div>}
    </div>
  );
}

function CompanySwitcher({ onImport }: { onImport: () => void }) {
  const { state, dispatch } = useStudio();
  const [companies, setCompanies] = useState<Array<{ id: string; name: string; agents: number }>>([]);
  return (
    <DropdownMenu.Root onOpenChange={(open) => { if (open) void listCompanies().then(setCompanies); }}>
      <DropdownMenu.Trigger asChild>
        <button className="company-switcher"><span className="logo-mark">{state.company.name.trim().charAt(0).toUpperCase() || "A"}</span><b>{state.company.name}</b><CaretDown /></button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu-content" side="bottom" align="start" sideOffset={6}>
          {companies.map((company) => (
            <DropdownMenu.Item key={company.id} onSelect={() => { if (company.id !== state.company.id) void switchCompany(company.id).then((next) => next && dispatch({ type: "company.create", company: next })); }}>
              <Buildings /><span>{company.name}</span>{company.id === state.company.id && <CheckCircle className="menu-check" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="menu-separator" />
          <DropdownMenu.Item onSelect={onImport}><FileArrowUp /><span>Import .agentpack</span></DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => dispatch({ type: "company.close" })}><Plus /><span>New company</span></DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function ExportMenu() {
  const { state } = useStudio();
  const selection = state.selection;
  const scopes: Array<{ scope: PackScope; label: string }> = [{ scope: { kind: "company" }, label: "Whole company" }];
  if (selection?.kind === "agent") scopes.push({ scope: { kind: "agent", id: selection.id }, label: `Agent: ${state.company.agents.find((agent) => agent.id === selection.id)?.title ?? ""}` });
  if (selection?.kind === "team") scopes.push({ scope: { kind: "team", id: selection.id }, label: `Team: ${state.company.teams.find((team) => team.id === selection.id)?.name ?? ""}` });
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild><button className="button primary export-button"><DownloadSimple /> <span>Export</span></button></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu-content" align="end" sideOffset={8}>
          {scopes.map(({ scope, label }) => (
            <DropdownMenu.Group key={label}>
              <DropdownMenu.Label>{label}</DropdownMenu.Label>
              {(["agentpack", "codex", "claude", "docker"] as HostTarget[]).map((target) => {
                const report = compatibility(state.company, target);
                return (
                  <DropdownMenu.Item key={target} onSelect={() => void exportPackage(state.company, target, scope)}>
                    <PackageIcon target={target} /><span>{targetName[target]}</span>
                    {report.degraded.length + report.unsupported.length > 0 && <Tag tone="warning" dot={false}>{report.degraded.length + report.unsupported.length}</Tag>}
                  </DropdownMenu.Item>
                );
              })}
            </DropdownMenu.Group>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function PackageIcon({ target }: { target: HostTarget }) { return target === "docker" ? <Cube /> : target === "agentpack" ? <Graph /> : <Robot />; }

function MissionDialog({ open, onOpenChange, onRun }: { open: boolean; onOpenChange: (open: boolean) => void; onRun: (mission: MissionSpec) => void }) {
  const { state, dispatch } = useStudio();
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [context, setContext] = useState("");
  const [artifacts, setArtifacts] = useState("Final recommendation");
  const [budget, setBudget] = useState(60000);
  const selectedAgent = state.selection?.kind === "agent" ? state.selection.id : "";
  const [mode, setMode] = useState<"team" | "agents">(selectedAgent || !state.company.teams.length ? "agents" : "team");
  const [teamId, setTeamId] = useState(state.selection?.kind === "team" ? state.selection.id : state.company.teams[0]?.id ?? "");
  const [agentIds, setAgentIds] = useState<string[]>(selectedAgent ? [selectedAgent] : []);
  const ready = mode === "team" ? Boolean(teamId) : agentIds.length > 0;

  function toggleAgent(id: string) {
    setAgentIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function create(run: boolean) {
    const now = new Date().toISOString();
    const mission: MissionSpec = {
      id: crypto.randomUUID(),
      title: title.trim() || "Untitled mission",
      objective: objective.trim(),
      assigneeType: mode === "team" ? "team" : "agent",
      assigneeId: mode === "team" ? teamId : agentIds[0],
      assigneeIds: mode === "team" ? [] : agentIds,
      context,
      artifacts: artifacts.split("\n").map((item) => item.trim()).filter(Boolean),
      budget: { maxTokens: budget },
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    dispatch({ type: "mission.add", mission });
    onOpenChange(false);
    setTitle(""); setObjective(""); setContext("");
    if (run) onRun(mission);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-card mission-dialog" aria-describedby={undefined}>
          <header className="dialog-head"><Dialog.Title>New mission</Dialog.Title><Dialog.Close className="icon-button ghost" aria-label="Close"><X /></Dialog.Close></header>
          <label>Title<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Prepare our Q1 product launch" /></label>
          <label>Objective<textarea rows={3} value={objective} onChange={(event) => setObjective(event.target.value)} placeholder="What must be true when the work is done?" /></label>
          <div className="assign-field">
            <span>Assign to</span>
            <div className="chip-row" role="group" aria-label="Assignment type">
              <button type="button" className={`choice-chip${mode === "team" ? " on" : ""}`} aria-pressed={mode === "team"} onClick={() => setMode("team")}>Team</button>
              <button type="button" className={`choice-chip${mode === "agents" ? " on" : ""}`} aria-pressed={mode === "agents"} onClick={() => setMode("agents")}>Agents</button>
            </div>
            {mode === "team" ? (
              <select aria-label="Team" value={teamId} onChange={(event) => setTeamId(event.target.value)}>
                {state.company.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            ) : (
              <div className="assignee-list" role="group" aria-label="Agents">
                {state.company.agents.map((agent) => (
                  <label key={agent.id}>
                    <input type="checkbox" checked={agentIds.includes(agent.id)} onChange={() => toggleAgent(agent.id)} />
                    <span>{agent.title} · {agent.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <label>Context<textarea rows={2} value={context} onChange={(event) => setContext(event.target.value)} placeholder="Evidence, constraints, links" /></label>
          <div className="two-fields">
            <label>Artifacts<textarea rows={2} value={artifacts} onChange={(event) => setArtifacts(event.target.value)} /></label>
            <label>Token budget<input type="number" min={1000} step={1000} value={budget} onChange={(event) => setBudget(Number(event.target.value) || 1000)} /></label>
          </div>
          <div className="dialog-actions">
            <button className="button" disabled={!objective.trim() || !ready} onClick={() => create(false)}>Save draft</button>
            <button className="button primary" disabled={!objective.trim() || !ready} onClick={() => create(true)}><Play /> Start mission</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ActivityView() {
  const { state, dispatch } = useStudio();
  const issues = validateCompany(state.company);
  const events = [...state.traces].reverse().slice(0, 200);
  return (
    <section className="operations-page">
      <PageHeader title="Activity" />
      <div className="dashboard-grid">
        <article className="panel">
          <header><h2>Mission events</h2></header>
          {events.length === 0 ? <p className="panel-empty">No events yet</p> : (
            <ol className="trace-list activity-trace">
              {events.map((event) => {
                const agent = state.company.agents.find((item) => item.id === event.agentId);
                const mission = state.company.missions.find((item) => item.id === event.missionId);
                return <li key={event.id}><i className={`trace-icon ${event.type.replace(".", "-")}`} /><div><b>{event.message}</b><small>{mission?.title ?? "Mission"}{agent ? ` · ${agent.title}` : ""} · <time>{new Date(event.timestamp).toLocaleTimeString()}</time></small></div></li>;
              })}
            </ol>
          )}
        </article>
        <article className="panel">
          <header><h2>Validation</h2><Tag tone={issues.length ? "warning" : "success"}>{issues.length || "Clear"}</Tag></header>
          <ul className="issue-list">
            {issues.length === 0 && <li className="good"><CheckCircle /> Ready to export</li>}
            {issues.map((issue, index) => <li key={index} className={issue.level}><WarningCircle /><button onClick={() => issue.target && dispatch({ type: "select", selection: issue.target })}>{issue.message}</button></li>)}
          </ul>
        </article>
      </div>
    </section>
  );
}
