"use client";

import { CaretDown, Check, Microphone, PaperPlaneRight, PencilSimple, Plus, UsersThree, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AgentAvatar } from "./agent-avatar";
import { groupTitle, groupTurns, recentTurns, threadTitle, type ChatMessage, type ChatThread } from "@/lib/agent-chat";
import { listGroups, listThreads, saveChat } from "@/lib/db";
import { loadKeys } from "@/lib/provider-keys";
import { useStudio } from "@/lib/studio-store";
import type { AgentSpec, SkillSpec } from "@/lib/studio-types";

const emptyMessages: ChatMessage[] = [];
const emptyChats: ChatThread[] = [];

interface Doc { name: string; text: string }
interface SpeechAlternative { transcript: string }
interface SpeechResult { 0: SpeechAlternative; length: number }
interface SpeechResultEvent { results: ArrayLike<SpeechResult> }
interface SpeechSession {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function speechCtor(): (new () => SpeechSession) | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { SpeechRecognition?: new () => SpeechSession; webkitSpeechRecognition?: new () => SpeechSession };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

function when(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function stageGlow(colors: string[]) {
  return colors.map((color, index) => {
    const x = colors.length === 1 ? 50 : 18 + (index * 64) / (colors.length - 1);
    return `radial-gradient(520px 240px at ${x}% 0, color-mix(in srgb, ${color} 24%, transparent), transparent 72%)`;
  }).join(", ");
}

function tokenLabel(count: number) {
  if (count < 1000) return `${count} tokens`;
  return `${(count / 1000).toFixed(count < 10000 ? 1 : 0)}k tokens`;
}

function HistoryRow({ chat, active, editing, draft, onOpen, onDraft, onStart, onCommit, onCancel }: { chat: ChatThread; active: boolean; editing: boolean; draft: string; onOpen: () => void; onDraft: (value: string) => void; onStart: () => void; onCommit: () => void; onCancel: () => void }) {
  return (
    <div className={`chat-history${active ? " active" : ""}`} role={editing ? undefined : "button"} tabIndex={editing ? undefined : 0} onClick={editing ? undefined : onOpen} onKeyDown={(event) => { if (!editing && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onOpen(); } }}>
      {editing ? (
        <input
          aria-label="Chat name"
          value={draft}
          autoFocus
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onDraft(event.target.value)}
          onBlur={(event) => { if (event.currentTarget.dataset.skip === "1") return; onCommit(); }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
            if (event.key === "Escape") { event.preventDefault(); event.currentTarget.dataset.skip = "1"; onCancel(); }
          }}
        />
      ) : (
        <>
          <strong onDoubleClick={(event) => { event.stopPropagation(); onStart(); }}>{chat.title}</strong>
          <small>{when(chat.updatedAt)}</small>
          <button className="icon-button chat-rename" type="button" aria-label={`Rename ${chat.title}`} onClick={(event) => { event.stopPropagation(); onStart(); }}><PencilSimple /></button>
        </>
      )}
    </div>
  );
}

export function ChatView() {
  const { state, dispatch } = useStudio();
  const agents = state.company.agents;
  const activeId = agents.some((agent) => agent.id === state.chatAgentId) ? state.chatAgentId! : agents[0]?.id ?? "";
  const agent = agents.find((item) => item.id === activeId);
  const companyId = state.company.id;
  const agentKey = `${companyId}:${activeId}`;
  const [catalog, setCatalog] = useState<Record<string, ChatThread[]>>({});
  const [loadedAgent, setLoadedAgent] = useState("");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState("");
  const [fault, setFault] = useState<{ id: string; text: string } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [filesFor, setFilesFor] = useState<{ key: string; files: Doc[] }>({ key: "", files: [] });
  const [picked, setPicked] = useState<{ key: string; model: string } | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [groups, setGroups] = useState<ChatThread[]>([]);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [pendingAgent, setPendingAgent] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [editMode, setEditMode] = useState<null | "instructions" | "skill" | "file">(null);
  const [savedNote, setSavedNote] = useState("");
  const chosen = useRef<Record<string, string | null>>({});
  const recognition = useRef<SpeechSession | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const ready = loadedAgent === agentKey;
  const chats = catalog[agentKey] ?? emptyChats;
  const group = groups.find((chat) => chat.id === groupId) ?? null;
  const open = group ?? (ready ? chats.find((chat) => chat.id === threadId) ?? null : null);
  const groupMembers = (group?.agentIds ?? []).map((id) => agents.find((item) => item.id === id)).filter((item): item is AgentSpec => Boolean(item));
  const isGroup = Boolean(group);
  const messages = open?.messages ?? emptyMessages;
  const pending = Boolean(open && pendingId === open.id);
  const scope = `${agentKey}:${open?.id ?? "new"}`;
  const draft = drafts[scope] ?? "";
  const files = filesFor.key === scope ? filesFor.files : [];
  const model = picked?.key === scope ? picked.model : (open?.model || agent?.model.model || "");
  const modelOptions = [...new Set([model, ...(agent ? [agent.model.model] : []), ...models].filter(Boolean))];

  useEffect(() => {
    if (!companyId || !activeId) return;
    const key = `${companyId}:${activeId}`;
    let cancelled = false;
    recognition.current?.stop();
    listThreads(companyId, activeId)
      .then((rows) => {
        if (cancelled) return;
        setCatalog((current) => (key in current ? current : { ...current, [key]: rows }));
        const next = key in chosen.current ? chosen.current[key] : (rows[0]?.id ?? null);
        chosen.current[key] = next;
        setThreadId(next);
        setLoadedAgent(key);
      })
      .catch(() => {
        if (!cancelled) setFault({ id: "load", text: "These chats could not be opened." });
      });
    return () => { cancelled = true; };
  }, [companyId, activeId]);

  useEffect(() => {
    if (!agent) return;
    const controller = new AbortController();
    const provider = agent.model.provider;
    fetch("/api/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, key: loadKeys()[provider] }),
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((body) => { if (!controller.signal.aborted) setModels(body.models ?? []); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [agent]);

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    listGroups(companyId)
      .then((rows) => {
        if (cancelled) return;
        setGroups(rows);
        setGroupId((current) => (rows.some((row) => row.id === current) ? current : null));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [companyId]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, pending, pendingAgent]);

  useEffect(() => () => recognition.current?.stop(), []);

  function setDraft(value: string) {
    setDrafts((current) => ({ ...current, [scope]: value }));
  }

  function setFiles(next: Doc[]) {
    setFilesFor({ key: scope, files: next });
  }

  function choose(id: string | null) {
    chosen.current[agentKey] = id;
    setThreadId(id);
    setGroupId(null);
    setFault(null);
    recognition.current?.stop();
    setListening(false);
  }

  function toggleGroupAgent(id: string) {
    setPickedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 4) return current;
      return [...current, id];
    });
  }

  function startGroup() {
    const members = pickedIds.map((id) => agents.find((item) => item.id === id)).filter((item): item is AgentSpec => Boolean(item));
    if (members.length < 2) return;
    const id = crypto.randomUUID();
    const thread: ChatThread = {
      id,
      companyId,
      agentId: `group:${id}`,
      agentIds: members.map((item) => item.id),
      title: groupTitle(members.map((item) => item.title)),
      messages: [],
      updatedAt: new Date().toISOString(),
      tokens: 0,
    };
    setGroups((current) => [thread, ...current.filter((item) => item.id !== id)]);
    setGroupId(id);
    setGroupOpen(false);
    void saveChat(thread).catch(() => undefined);
  }

  function beginRename(chat: ChatThread) {
    setEditingId(chat.id);
    setNameDraft(chat.title);
  }

  function commitRename(chat: ChatThread) {
    const title = nameDraft.trim().replace(/\s+/g, " ").slice(0, 60);
    setEditingId(null);
    if (!title || title === chat.title) return;
    const saved = { ...chat, title, renamed: true };
    if ((chat.agentIds?.length ?? 0) > 1) setGroups((current) => current.map((item) => (item.id === saved.id ? saved : item)));
    else setCatalog((current) => ({ ...current, [agentKey]: (current[agentKey] ?? []).map((item) => (item.id === saved.id ? saved : item)) }));
    void saveChat(saved).catch(() => undefined);
  }

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const next = [...files];
    for (const file of [...list].slice(0, 3)) {
      if (file.size > 200_000) {
        setFault({ id: open?.id ?? "new", text: `${file.name} is too large. Use a text document under 200 KB.` });
        continue;
      }
      const text = await file.text();
      if (text.includes("\u0000")) {
        setFault({ id: open?.id ?? "new", text: `${file.name} needs to be a text document.` });
        continue;
      }
      next.push({ name: file.name, text: text.slice(0, 12000) });
    }
    setFiles(next.slice(0, 3));
    if (fileRef.current) fileRef.current.value = "";
  }

  function toggleMic() {
    if (listening) {
      recognition.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = speechCtor();
    if (!Ctor) {
      setFault({ id: open?.id ?? "new", text: "Dictation is not available in this browser." });
      return;
    }
    const base = draft.trim() ? `${draft.trim()} ` : "";
    const session = new Ctor();
    session.lang = "en-US";
    session.continuous = true;
    session.interimResults = true;
    session.onresult = (event) => {
      let said = "";
      for (let index = 0; index < event.results.length; index += 1) said += event.results[index][0].transcript;
      setDraft(`${base}${said}`);
    };
    session.onend = () => setListening(false);
    session.onerror = () => setListening(false);
    recognition.current = session;
    session.start();
    setListening(true);
  }

  function applyAgentUpdate() {
    if (!agent) return;
    const text = draft.trim();
    if (editMode === "skill") {
      if (!text) return;
      const existing = state.company.skills.find((skill) => skill.name.toLowerCase() === text.toLowerCase());
      if (existing && agent.skillIds.includes(existing.id)) {
        setSavedNote(`${existing.name} is already on this agent.`);
        setDraft("");
        return;
      }
      const slug = `skill-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "custom"}`;
      const id = existing?.id ?? (state.company.skills.some((skill) => skill.id === slug) ? `${slug}-${crypto.randomUUID().slice(0, 4)}` : slug);
      const skill: SkillSpec = existing ?? {
        id,
        name: text,
        description: text,
        trigger: `Use when the work needs ${text.toLowerCase()}.`,
        inputs: ["What the person just asked"],
        workflow: [`Use ${text} as part of how you think, and say it in your own words.`],
        outputs: ["A direct answer"],
        boundaries: ["Do not invent evidence"],
      };
      dispatch({ type: "skill.assign", agentId: agent.id, skill });
      setSavedNote(`Added ${skill.name}. This agent uses it everywhere.`);
    } else {
      const block = [text, ...files.map((file) => `Reference: ${file.name}\n${file.text}`)].filter(Boolean).join("\n\n");
      if (!block) return;
      dispatch({ type: "agent.update", id: agent.id, patch: { instructions: `${agent.instructions}\n\n${block}`.trim() } });
      setSavedNote(editMode === "file" ? "Added that file to this agent. It follows them everywhere." : "Instructions updated. This agent follows them everywhere.");
    }
    setDraft("");
    setFiles([]);
  }

  async function send() {
    if (editMode && !isGroup) {
      applyAgentUpdate();
      return;
    }
    const spoken = draft.trim();
    const attached = files.map((file) => `Document: ${file.name}\n${file.text}`).join("\n\n");
    const content = [spoken, attached].filter(Boolean).join("\n\n");
    const speakers = isGroup ? groupMembers : agent ? [agent] : [];
    if (!content || !ready || pending || speakers.length === 0) return;
    const key = isGroup ? `group:${companyId}` : agentKey;
    const id = open?.id ?? crypto.randomUUID();
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content, createdAt: new Date().toISOString() };
    const next = [...messages, userMessage];
    let thread: ChatThread = {
      id,
      companyId,
      agentId: isGroup ? `group:${id}` : agent!.id,
      agentIds: isGroup ? speakers.map((item) => item.id) : undefined,
      title: open?.renamed ? open.title : threadTitle(next),
      renamed: open?.renamed,
      messages: next,
      updatedAt: userMessage.createdAt,
      needsKey: false,
      model: isGroup ? undefined : model,
      tokens: open?.tokens ?? 0,
    };
    const remember = (saved: ChatThread) => {
      if (isGroup) setGroups((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      else setCatalog((current) => ({ ...current, [key]: [saved, ...(current[key] ?? []).filter((item) => item.id !== saved.id)] }));
    };
    if (!isGroup) { chosen.current[agentKey] = id; setThreadId(id); }
    else setGroupId(id);
    setDraft("");
    setFiles([]);
    setFault(null);
    setPendingId(id);
    remember(thread);
    await saveChat(thread).catch(() => undefined);
    const names = Object.fromEntries(speakers.map((item) => [item.id, item.title]));
    try {
      for (const speaker of speakers) {
        setPendingAgent(speaker.id);
        const others = speakers.filter((item) => item.id !== speaker.id).map((item) => item.title).join(", ");
        const instructions = isGroup ? `${speaker.instructions}\n\nYou are in a group chat with ${others}. Speak only as the ${speaker.title}. Do not write the other agents' replies.` : speaker.instructions;
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agent: { ...speaker, instructions, model: { ...speaker.model, model: isGroup ? speaker.model.model : (model || speaker.model.model) } },
            company: { name: state.company.name, skills: state.company.skills, tools: state.company.tools },
            messages: isGroup ? groupTurns(speaker.id, thread.messages, names) : recentTurns(thread.messages),
            keys: loadKeys(),
          }),
        });
        const body = await response.json();
        if (body.error) {
          const needsKey = /API key/i.test(body.error);
          thread = { ...thread, needsKey };
          remember(thread);
          await saveChat(thread).catch(() => undefined);
          if (!needsKey) setFault({ id, text: body.error });
          return;
        }
        const reply: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: body.text, createdAt: new Date().toISOString(), agentId: isGroup ? speaker.id : undefined };
        thread = { ...thread, messages: [...thread.messages, reply], updatedAt: reply.createdAt, needsKey: false, tokens: (thread.tokens ?? 0) + (body.tokens ?? 0) };
        remember(thread);
        await saveChat(thread);
      }
    } catch {
      setFault({ id, text: "The reply did not come back. Try again." });
    } finally {
      setPendingAgent("");
      setPendingId((current) => (current === id ? "" : current));
    }
  }

  if (!agent) return <div className="empty-state"><h2>Add an agent before starting a chat</h2></div>;
  const faultHere = fault && (fault.id === (open?.id ?? "new") || fault.id === "load");

  return (
    <section className="chat-page" style={{ "--agent": agent.appearance.color, "--glow": stageGlow(isGroup && groupMembers.length ? groupMembers.map((item) => item.appearance.color) : [agent.appearance.color]) } as CSSProperties}>
      <aside className="chat-side">
        <div className="chat-agent-block">
          <p className="chat-col-label">Agent</p>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button className="chat-agent-switch" type="button" aria-label="Change agent">
                <AgentAvatar appearance={agent.appearance} size={28} state={agent.state} />
                <span><strong>{agent.title}</strong><small>{agent.name}</small></span>
                <CaretDown />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="menu-content chat-agent-menu" side="bottom" align="start" sideOffset={4}>
                {agents.map((item) => (
                  <DropdownMenu.Item key={item.id} className={item.id === agent.id ? "is-current" : undefined} onSelect={() => { setGroupId(null); dispatch({ type: "chat.open", agentId: item.id }); }}>
                    <AgentAvatar appearance={item.appearance} size={22} state={item.state} />
                    <span>{item.title}</span>
                    {item.id === agent.id && <Check className="menu-check" weight="bold" />}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
        <div className="chat-chats">
          <div className="chat-chats-head">
            <strong>Chats</strong>
            <button className={`icon-button chat-plus${ready && !group && threadId === null ? " on" : ""}`} type="button" data-tip="New chat" aria-label="New chat" aria-pressed={ready && !group && threadId === null} onClick={() => choose(null)}><Plus /></button>
          </div>
          <div className="chat-list-items">
            {chats.map((chat) => (
              <HistoryRow key={chat.id} chat={chat} active={!group && chat.id === open?.id} editing={editingId === chat.id} draft={nameDraft} onOpen={() => choose(chat.id)} onDraft={setNameDraft} onStart={() => beginRename(chat)} onCommit={() => commitRename(chat)} onCancel={() => setEditingId(null)} />
            ))}
            {ready && chats.length === 0 && <p className="chat-list-empty">No chats yet</p>}
          </div>
        </div>
        <div className="chat-groups">
          <div className="chat-chats-head">
            <strong>Groups</strong>
            <button className="icon-button chat-plus chat-group-new" type="button" data-tip="New group" aria-label="New group" onClick={() => { setPickedIds([]); setGroupOpen(true); }}><UsersThree /><Plus /></button>
          </div>
          <div className="chat-list-items">
            {groups.map((chat) => (
              <HistoryRow key={chat.id} chat={chat} active={chat.id === group?.id} editing={editingId === chat.id} draft={nameDraft} onOpen={() => setGroupId(chat.id)} onDraft={setNameDraft} onStart={() => beginRename(chat)} onCommit={() => commitRename(chat)} onCancel={() => setEditingId(null)} />
            ))}
            {groups.length === 0 && <p className="chat-list-empty">No groups yet</p>}
          </div>
        </div>
      </aside>
      <div className="chat-stage">
        <header className="chat-head">
          {isGroup ? (
            <div className="chat-head-faces">{groupMembers.map((item) => <AgentAvatar key={item.id} appearance={item.appearance} size={28} state={pendingAgent === item.id ? "working" : item.state} />)}</div>
          ) : <AgentAvatar appearance={agent.appearance} size={36} state={agent.state} />}
          <div>
            <strong>{isGroup ? groupTitle(groupMembers.map((item) => item.title)) : agent.title}</strong>
            <span>{isGroup ? `${groupMembers.length} agents` : agent.name}</span>
          </div>
        </header>
        <div className="chat-log" ref={log}>
          <div className="chat-thread">
          {ready && !open && !pending && (
            <div className="chat-empty">
              <AgentAvatar appearance={agent.appearance} size={64} state={agent.state} />
              <p>Ask {agent.title} to do the work.</p>
            </div>
          )}
          {isGroup && open && messages.length === 0 && !pending && (
            <div className="chat-empty">
              <div className="chat-head-faces">{groupMembers.map((item) => <AgentAvatar key={item.id} appearance={item.appearance} size={36} state={item.state} />)}</div>
              <p>Ask the group to do the work.</p>
            </div>
          )}
          {messages.map((message) => {
            const speaker = message.agentId ? agents.find((item) => item.id === message.agentId) ?? agent : agent;
            const named = isGroup && message.role === "assistant";
            return (
              <article key={message.id} className={`chat-row ${message.role}${named ? " named" : ""}`}>
                {message.role === "assistant" && <AgentAvatar appearance={speaker.appearance} size={28} state={speaker.state} />}
                <div className={`chat-bubble ${message.role}`} style={{ "--agent": speaker.appearance.color } as CSSProperties}>
                  {named && <p className="chat-sender"><b>{speaker.name}</b><span>{speaker.title}</span></p>}
                  <p>{message.content}</p>
                </div>
              </article>
            );
          })}
          {pending && (() => {
            const speaker = agents.find((item) => item.id === pendingAgent) ?? agent;
            return (
              <article className={`chat-row assistant${isGroup ? " named" : ""}`}>
                <AgentAvatar appearance={speaker.appearance} size={28} state="working" />
                <div className="chat-bubble assistant pending" style={{ "--agent": speaker.appearance.color } as CSSProperties}>
                  {isGroup && <p className="chat-sender"><b>{speaker.name}</b><span>{speaker.title}</span></p>}
                  <p>Writing…</p>
                </div>
              </article>
            );
          })()}
          {faultHere && <p className="chat-error" role="alert">{fault.text}</p>}
          </div>
        </div>
        <div className="chat-dock">
          {open?.needsKey && (
            <p className="chat-key-line" role="status">
              Add an API key in Settings to chat.
              <button type="button" onClick={() => dispatch({ type: "section", section: "settings" })}>Open Settings</button>
            </p>
          )}
          {savedNote && <p className="chat-saved" role="status">{savedNote}</p>}
          <form className={`chat-composer${editMode ? " editing" : ""}`} onSubmit={(event) => { event.preventDefault(); void send(); }}>
            {editMode && (
              <div className="chat-edit-modes">
                {(["instructions", "skill", "file"] as const).map((mode) => (
                  <button key={mode} type="button" className={editMode === mode ? "on" : ""} aria-pressed={editMode === mode} onClick={() => setEditMode(mode)}>
                    {mode === "instructions" ? "Instructions" : mode === "skill" ? "Skill" : "File"}
                  </button>
                ))}
              </div>
            )}
            {files.length > 0 && (
              <div className="chat-files">
                {files.map((file) => (
                  <span key={file.name}><b>{file.name}</b><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((item) => item.name !== file.name))}><X /></button></span>
                ))}
              </div>
            )}
            <textarea
              aria-label={editMode === "skill" ? "Skill name" : editMode ? "Agent update" : isGroup ? "Message the group" : `Message ${agent.title}`}
              placeholder={editMode === "instructions" ? "Add an instruction this agent should follow" : editMode === "skill" ? "Name a skill to add" : editMode === "file" ? "Add a note, or attach a file this agent should keep" : isGroup ? "Message the group" : `Message ${agent.title}`}
              value={draft}
              rows={1}
              disabled={!ready || pending}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }}
            />
            <div className="chat-composer-bar">
              {!isGroup && <button className={`icon-button${editMode ? " on" : ""}`} type="button" aria-pressed={Boolean(editMode)} aria-label={editMode ? "Stop updating the agent" : "Update agent"} data-tip="Update agent" disabled={!ready || pending} onClick={() => { setEditMode(editMode ? null : "instructions"); setSavedNote(""); }}><PencilSimple /></button>}
              <button className="icon-button" type="button" aria-label={editMode === "file" ? "Attach a file to this agent" : "Upload document"} disabled={!ready || pending || editMode === "skill"} onClick={() => fileRef.current?.click()}><Plus /></button>
              <input ref={fileRef} type="file" hidden accept=".txt,.md,.csv,.json,.html,text/plain" multiple onChange={(event) => void addFiles(event.target.files)} />
              {!isGroup && (
                <select aria-label="Model" value={model} disabled={!ready || pending} onChange={(event) => setPicked({ key: scope, model: event.target.value })}>
                  {modelOptions.map((id) => <option key={id} value={id}>{id}</option>)}
                </select>
              )}
              <span className="chat-tokens">{tokenLabel(open?.tokens ?? 0)}</span>
              <button className={`icon-button${listening ? " live" : ""}`} type="button" aria-label={listening ? "Stop dictation" : "Dictate"} aria-pressed={listening} disabled={!ready || pending} onClick={toggleMic}><Microphone /></button>
              <button className="button primary" type="submit" disabled={!ready || pending || (editMode === "skill" ? !draft.trim() : !draft.trim() && files.length === 0)} aria-label={editMode ? "Update agent" : "Send"}><PaperPlaneRight /></button>
            </div>
          </form>
        </div>
      </div>
      <Dialog.Root open={groupOpen} onOpenChange={setGroupOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-card" aria-describedby={undefined}>
            <div className="dialog-head">
              <Dialog.Title asChild><h2>Group chat</h2></Dialog.Title>
              <span>2–4 agents</span>
            </div>
            <div className="assignee-list">
              {agents.map((item) => (
                <label key={item.id}>
                  <input type="checkbox" checked={pickedIds.includes(item.id)} disabled={!pickedIds.includes(item.id) && pickedIds.length >= 4} onChange={() => toggleGroupAgent(item.id)} />
                  <AgentAvatar appearance={item.appearance} size={22} state={item.state} />
                  {item.title}
                </label>
              ))}
            </div>
            <div className="dialog-actions">
              <button className="button" type="button" onClick={() => setGroupOpen(false)}>Cancel</button>
              <button className="button primary" type="button" disabled={pickedIds.length < 2} onClick={startGroup}>Start</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
