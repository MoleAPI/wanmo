import { webStorage } from "@/lib/utils/base";
import { parseTextDraft, type TextDraft } from "./text-draft";

export const TEXT_HISTORY_KEY = "wanmo.studio.text.history.v1";
export const TEXT_HISTORY_LIMIT = 20;
const MAX_BYTES = 1_000_000;
const MAX_OUTPUT = 20_000;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type TextHistoryEntry = {
  id: string;
  createdAt: number;
  draft: TextDraft;
  outputs: string[];
};

export const TEXT_PRESETS = [
  { id: "LAUNCH", scene: "EMAIL", style: "CONCISE", length: "SHORT" },
  { id: "PRD", scene: "CUSTOM", style: "FORMAL", length: "LONG" },
  { id: "REVIEW", scene: "CUSTOM", style: "CONCISE", length: "LONG" },
  { id: "WEEKLY", scene: "SPEECH", style: "CONCISE", length: "SHORT" },
  { id: "COMPARE", scene: "ARTICLE", style: "FORMAL", length: "LONG" },
  { id: "POLISH", scene: "CUSTOM", style: "CONCISE", length: "SHORT" },
  { id: "REPLY", scene: "EMAIL", style: "FORMAL", length: "SHORT" },
  { id: "SOCIAL", scene: "SOCIAL", style: "STORY", length: "SHORT" },
] as const satisfies readonly {
  id: string;
  scene: TextDraft["scene"];
  style: TextDraft["style"];
  length: TextDraft["length"];
}[];

export function filterTextPresets(scene: TextDraft["scene"] | "all") {
  return TEXT_PRESETS.filter(
    (preset) => scene === "all" || preset.scene === scene,
  );
}

function parseEntry(value: unknown): TextHistoryEntry | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<TextHistoryEntry>;
  if (
    typeof row.id !== "string" ||
    !row.id ||
    row.id.length > 100 ||
    typeof row.createdAt !== "number" ||
    !Number.isSafeInteger(row.createdAt) ||
    row.createdAt > 8_640_000_000_000_000 ||
    row.createdAt <= 0 ||
    !Array.isArray(row.outputs)
  )
    return null;
  const outputs = row.outputs
    .filter((text): text is string => typeof text === "string" && !!text.trim())
    .slice(0, 5)
    .map((text) => text.slice(0, MAX_OUTPUT));
  if (!outputs.length) return null;
  return {
    id: row.id,
    createdAt: row.createdAt,
    draft: parseTextDraft(row.draft),
    outputs,
  };
}

export function readTextHistory(
  storage: StorageAccess | null = webStorage("localStorage"),
): TextHistoryEntry[] {
  try {
    const raw = storage?.getItem(TEXT_HISTORY_KEY);
    if (!raw || new TextEncoder().encode(raw).length > MAX_BYTES) return [];
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data)
      ? data
          .slice(0, TEXT_HISTORY_LIMIT)
          .map(parseEntry)
          .filter((row): row is TextHistoryEntry => row !== null)
      : [];
  } catch {
    return [];
  }
}

export function saveTextHistory(
  entry: TextHistoryEntry,
  storage: StorageAccess | null = webStorage("localStorage"),
): TextHistoryEntry[] | null {
  const valid = parseEntry(entry);
  if (!valid || !storage) return null;
  const entries = [
    valid,
    ...readTextHistory(storage).filter((row) => row.id !== valid.id),
  ].slice(0, TEXT_HISTORY_LIMIT);
  try {
    while (new TextEncoder().encode(JSON.stringify(entries)).length > MAX_BYTES)
      entries.pop();
    storage.setItem(TEXT_HISTORY_KEY, JSON.stringify(entries));
    return entries;
  } catch {
    return null;
  }
}

export function deleteTextHistory(
  id: string,
  storage: StorageAccess | null = webStorage("localStorage"),
): TextHistoryEntry[] | null {
  if (!storage) return null;
  const entries = readTextHistory(storage).filter((row) => row.id !== id);
  try {
    storage.setItem(TEXT_HISTORY_KEY, JSON.stringify(entries));
    return entries;
  } catch {
    return null;
  }
}

export function clearTextHistory(
  storage: StorageAccess | null = webStorage("localStorage"),
): boolean {
  try {
    if (!storage) return false;
    storage.removeItem(TEXT_HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}
