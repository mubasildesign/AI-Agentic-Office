import type { ModelPolicy } from "./studio-types";

export type ProviderId = ModelPolicy["provider"];

export const providerNames: Record<ProviderId, string> = {
  gemini: "Google Gemini",
  anthropic: "Anthropic",
  openai: "OpenAI",
};

export const providerModels: Record<ProviderId, string> = {
  gemini: "gemini-3.5-flash",
  anthropic: "claude-sonnet-4-5",
  openai: "gpt-5.2",
};

export type KeySet = Partial<Record<ProviderId, string>>;

const STORAGE_KEY = "ai-office-provider-keys";
const emptyKeys: KeySet = {};
export function emptyKeySnapshot() { return emptyKeys; }
const listeners = new Set<() => void>();
let snapshot: KeySet = emptyKeys;
let loaded = false;

function remember(next: KeySet) {
  snapshot = next;
  loaded = true;
  listeners.forEach((listener) => listener());
}

export function subscribeKeys(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Browser-only. Keys never enter the company document or an export. */
export function loadKeys(): KeySet {
  if (typeof window === "undefined") return emptyKeys;
  if (loaded) return snapshot;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as KeySet;
    snapshot = Object.fromEntries(Object.entries(parsed).filter(([, value]) => typeof value === "string" && value.trim())) as KeySet;
  } catch {
    snapshot = emptyKeys;
  }
  loaded = true;
  return snapshot;
}

export function saveKeys(keys: KeySet) {
  const next = { ...loadKeys() };
  (Object.keys(providerNames) as ProviderId[]).forEach((id) => {
    const value = keys[id];
    if (value === undefined) return;
    if (value.trim()) next[id] = value.trim();
    else delete next[id];
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  remember(next);
  return next;
}

export function clearKey(id: ProviderId) {
  const next = { ...loadKeys() };
  delete next[id];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  remember(next);
}
