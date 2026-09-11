/**
 * Local settings persistence (spec §9.2). Uses chrome.storage.local for a
 * small amount of non-sensitive UI state. Privacy-relevant options default to
 * the most private choice: no recent-tool history retention beyond tool ids, no
 * crash recovery, no signature storage.
 */

import { REVIEW } from '../../config/review';

export interface Settings {
  /** Remember which tools were used recently (tool ids only, never filenames). */
  rememberRecentTools: boolean;
  recentTools: string[];
  /** Keep recoverable temporary data across reloads. Off by default. */
  crashRecoveryEnabled: boolean;
  /** Allow saving signature appearances locally. Off by default. */
  saveSignatures: boolean;
  /** UI theme preference. */
  theme: 'system' | 'light' | 'dark';
  /** Default export DPI for PDF→image. */
  defaultDpi: number;
}

export const DEFAULT_SETTINGS: Settings = {
  rememberRecentTools: true,
  recentTools: [],
  crashRecoveryEnabled: false,
  saveSignatures: false,
  theme: 'system',
  defaultDpi: 150,
};

const KEY = 'unlimitedpdf.settings';
const REVIEW_USAGE_KEY = 'review:usageCount';
const REVIEW_STATE_KEY = 'review:state';

export type ReviewState = 'pending' | 'dismissed' | 'done';

type StorageArea = {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
};

function area(): StorageArea | null {
  const c = (globalThis as { chrome?: typeof chrome }).chrome;
  if (c?.storage?.local) return c.storage.local as unknown as StorageArea;
  return null;
}

// In-memory fallback for non-extension contexts (tests).
let memory: Settings = { ...DEFAULT_SETTINGS };
let reviewUsageMemory = 0;
let reviewStateMemory: ReviewState = 'pending';

export async function loadSettings(): Promise<Settings> {
  const store = area();
  if (!store) return { ...memory };
  const raw = await store.get(KEY);
  const value = raw[KEY] as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(value ?? {}) };
}

export async function saveSettings(next: Settings): Promise<void> {
  const store = area();
  memory = { ...next };
  if (!store) return;
  await store.set({ [KEY]: next });
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const next = { ...current, ...patch };
  await saveSettings(next);
  return next;
}

/** Record a used tool id at the head of the recent list (deduped, capped). */
export async function pushRecentTool(toolId: string): Promise<Settings> {
  const current = await loadSettings();
  if (!current.rememberRecentTools) return current;
  const recent = [toolId, ...current.recentTools.filter((t) => t !== toolId)].slice(0, 8);
  return updateSettings({ recentTools: recent });
}

/** Clear all persisted settings back to defaults. */
export async function resetSettings(): Promise<Settings> {
  const store = area();
  memory = { ...DEFAULT_SETTINGS };
  reviewUsageMemory = 0;
  reviewStateMemory = 'pending';
  if (store) await store.remove([KEY, REVIEW_USAGE_KEY, REVIEW_STATE_KEY]);
  return { ...DEFAULT_SETTINGS };
}

function normalizeReviewState(value: unknown): ReviewState {
  return value === 'dismissed' || value === 'done' ? value : 'pending';
}

export async function getReviewState(): Promise<ReviewState> {
  const store = area();
  if (!store) return reviewStateMemory;
  const raw = await store.get(REVIEW_STATE_KEY);
  return normalizeReviewState(raw[REVIEW_STATE_KEY]);
}

export async function setReviewState(state: ReviewState): Promise<void> {
  const store = area();
  reviewStateMemory = state;
  if (!store) return;
  await store.set({ [REVIEW_STATE_KEY]: state });
}

export async function getReviewUsageCount(): Promise<number> {
  const store = area();
  if (!store) return reviewUsageMemory;
  const raw = await store.get(REVIEW_USAGE_KEY);
  const value = raw[REVIEW_USAGE_KEY];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Increment the local-only successful tool usage counter and return the new total. */
export async function recordReviewUsage(): Promise<number> {
  const next = (await getReviewUsageCount()) + 1;
  const store = area();
  reviewUsageMemory = next;
  if (store) await store.set({ [REVIEW_USAGE_KEY]: next });
  return next;
}

/** True when the user has used the extension enough and has not yet responded. */
export async function shouldPromptForReview(): Promise<boolean> {
  if ((await getReviewState()) !== 'pending') return false;
  return (await getReviewUsageCount()) >= REVIEW.promptAfterUses;
}
