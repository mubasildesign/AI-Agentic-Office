"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { PageHeader, Tag } from "./ui";
import { clearKey, emptyKeySnapshot, loadKeys, providerModels, providerNames, saveKeys, subscribeKeys, type KeySet, type ProviderId } from "@/lib/provider-keys";
import { useStudio } from "@/lib/studio-store";
import { serverThemeChoice, setThemeChoice, subscribeTheme, themeChoice, type ThemeChoice } from "@/lib/theme";

const providers: ProviderId[] = ["gemini", "anthropic", "openai"];
const themes: Array<[ThemeChoice, string]> = [["light", "Light"], ["dark", "Dark"], ["system", "System"]];

function CommitField({ label, value, multiline, onCommit }: { label: string; value: string; multiline?: boolean; onCommit: (value: string) => void }) {
  const [source, setSource] = useState(value);
  const [draft, setDraft] = useState(value);
  if (value !== source) { setSource(value); setDraft(value); }
  const commit = () => { if (draft !== value) onCommit(draft); };
  return (
    <div className="settings-row">
      <b>{label}</b>
      <div className="settings-control">
        {multiline
          ? <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} />
          : <input value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} />}
      </div>
    </div>
  );
}

export function SettingsView() {
  const { state, dispatch } = useStudio();
  const saved = useSyncExternalStore(subscribeKeys, loadKeys, emptyKeySnapshot);
  const theme = useSyncExternalStore(subscribeTheme, themeChoice, serverThemeChoice);
  const [draft, setDraft] = useState<KeySet>({});
  const [visible, setVisible] = useState<Partial<Record<ProviderId, boolean>>>({});
  const [host, setHost] = useState<Partial<Record<ProviderId, boolean>>>({});
  const [model, setModel] = useState<ProviderId>("gemini");
  const [lists, setLists] = useState<Partial<Record<ProviderId, string[]>>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/providers").then((response) => response.json()).then((body) => setHost(body.providers ?? {})).catch(() => setHost({}));
  }, []);
  useEffect(() => {
    if (!saved[model] && !host[model]) return;
    const provider = model;
    const controller = new AbortController();
    fetch("/api/models", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, key: saved[model] }), signal: controller.signal })
      .then((response) => response.json())
      .then((body) => { if (!controller.signal.aborted) setLists((current) => ({ ...current, [provider]: body.models ?? [] })); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [model, saved, host]);

  function save(id: ProviderId) {
    saveKeys({ [id]: draft[id] ?? "" });
    setDraft({ ...draft, [id]: "" });
    setNotice(`${providerNames[id]} key saved in this browser.`);
  }

  function applyModel() {
    dispatch({
      type: "company.replace",
      company: { ...state.company, updatedAt: new Date().toISOString(), agents: state.company.agents.map((agent) => ({ ...agent, model: { ...agent.model, provider: model, model: providerModels[model] } })) },
      notice: `Every agent now uses ${providerNames[model]}.`,
    });
  }

  const listed = saved[model] || host[model] ? lists[model] ?? [] : [];
  const using = providers
    .map((id) => ({ id, count: state.company.agents.filter((agent) => agent.model.provider === id).length }))
    .filter((item) => item.count > 0)
    .map((item) => `${item.count} on ${item.id === "gemini" ? "Gemini" : providerNames[item.id]}`)
    .join(", ") || "No agents yet";

  return (
    <section className="operations-page">
      <PageHeader title="Settings" />

      <div className="settings-block">
        <h2>Appearance</h2>
        <div className="settings-card">
          <div className="settings-row">
            <div><b>Theme</b><span>Applies across the studio.</span></div>
            <div className="settings-control">
              <div className="segment" role="radiogroup" aria-label="Theme">
                {themes.map(([id, label]) => (
                  <button key={id} className={theme === id ? "active" : ""} role="radio" aria-checked={theme === id} onClick={() => setThemeChoice(id)}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="settings-block">
        <h2>Company</h2>
        <div className="settings-card">
          <CommitField label="Name" value={state.company.name} onCommit={(name) => dispatch({ type: "company.update", patch: { name } })} />
          <CommitField label="Description" value={state.company.description} multiline onCommit={(description) => dispatch({ type: "company.update", patch: { description } })} />
        </div>
      </div>

      <div className="settings-block">
        <h2>Models</h2>
        <div className="settings-card">
          <div className="settings-row">
            <div><b>Provider</b><span>{using || "No agents yet"}</span></div>
            <div className="settings-control">
              <select aria-label="Provider for every agent" value={model} onChange={(event) => setModel(event.target.value as ProviderId)}>
                {providers.map((id) => <option key={id} value={id}>{providerNames[id]} · {providerModels[id]}</option>)}
              </select>
              <button className="button" onClick={applyModel}>Apply to every agent</button>
            </div>
          </div>
          {listed.length > 0 && (
            <div className="settings-row top">
              <b>From this key</b>
              <div className="chip-row">
                {listed.slice(0, 8).map((id) => <span key={id} className={`choice-chip${id === providerModels[model] ? " on" : ""}`}>{id}</span>)}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="settings-block">
        <h2>API keys</h2>
        <div className="settings-card">
          {providers.map((id) => {
            const onThisBrowser = Boolean(saved[id]);
            const onHost = Boolean(host[id]);
            return (
              <div className="settings-row" key={id}>
                <div>
                  <b>{providerNames[id]}</b>
                  <span className="mono">{providerModels[id]}</span>
                </div>
                <div className="settings-control">
                  <Tag tone={onThisBrowser || onHost ? "success" : "neutral"}>{onThisBrowser ? "Saved in this browser" : onHost ? "On this host" : "Not set"}</Tag>
                  <div className="key-field">
                    <input type={visible[id] ? "text" : "password"} autoComplete="off" spellCheck={false} aria-label={`${providerNames[id]} API key`} placeholder={onThisBrowser ? "Saved. Paste to replace." : "Paste an API key"} value={draft[id] ?? ""} onChange={(event) => setDraft({ ...draft, [id]: event.target.value })} />
                    <button className="icon-button" type="button" aria-label={visible[id] ? "Hide key" : "Show key"} onClick={() => setVisible({ ...visible, [id]: !visible[id] })}>{visible[id] ? <EyeSlash /> : <Eye />}</button>
                  </div>
                  <button className="button primary" disabled={!draft[id]?.trim()} onClick={() => save(id)}>Save</button>
                  {onThisBrowser && <button className="button" onClick={() => { clearKey(id); setNotice(`${providerNames[id]} key removed from this browser.`); }}>Remove</button>}
                </div>
              </div>
            );
          })}
        </div>
        <p className="settings-note">Keys stay in this browser. They are not part of the company, and exports never include them. A host can set GEMINI_API_KEY so a demo runs without a pasted key.</p>
        {notice && <p className="settings-note">{notice}</p>}
      </div>
    </section>
  );
}
