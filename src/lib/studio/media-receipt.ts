import { rec, safeJsonParse, webStorage } from "@/lib/utils/base";
import { parseStudioDraft, type StudioDraft } from "./studio-params";
import type { StudioMediaType } from "./demo-manifest";

type Receipt = { scope: string; id: string; sourceConvId?: string };
const storageKey = (kind: StudioMediaType) => "studio-last-task:" + kind;

export function readMediaReceipt(
  kind: StudioMediaType,
  scope: string,
): Receipt | null {
  const storage = webStorage("sessionStorage");
  try {
    const row = rec(safeJsonParse(storage?.getItem(storageKey(kind)), null));
    if (
      !row ||
      row.scope !== scope ||
      typeof row.id !== "string" ||
      !row.id ||
      row.id.length > 256
    )
      return null;
    return {
      scope,
      id: row.id,
      ...(typeof row.sourceConvId === "string" && {
        sourceConvId: row.sourceConvId,
      }),
    };
  } catch {
    return null;
  }
}

export function writeMediaReceipt(kind: StudioMediaType, receipt: Receipt) {
  try {
    webStorage("sessionStorage")?.setItem(
      storageKey(kind),
      JSON.stringify(receipt),
    );
  } catch {
    /* A tab that disables storage can still complete its current run. */
  }
}

export type StudioHistoryEntry = {
  id: string;
  createdAt: number;
  draft: StudioDraft;
  hasReference: boolean;
  outputs: { url: string; mime: string }[];
};

export const STUDIO_HISTORY_KEY = "studio-history-v1";

function outputUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4096) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return typeof value === "string" && value.startsWith("/images/models/");
  }
}

/** Re-read only known fields; never persist attachment bytes or signed-in data. */
export function readStudioHistory(): StudioHistoryEntry[] {
  try {
    const rows: unknown = safeJsonParse(
      webStorage("localStorage")?.getItem(STUDIO_HISTORY_KEY),
      [],
    );
    if (!Array.isArray(rows)) return [];
    return rows
      .flatMap((value): StudioHistoryEntry[] => {
        const row = rec(value);
        if (
          !row ||
          typeof row.id !== "string" ||
          row.id.length > 256 ||
          typeof row.createdAt !== "number" ||
          !Number.isFinite(row.createdAt) ||
          row.createdAt < 0 ||
          row.createdAt > 8640000000000000
        )
          return [];
        const draft = parseStudioDraft(JSON.stringify(row.draft));
        if (!draft) return [];
        const outputs = (Array.isArray(row.outputs) ? row.outputs : [])
          .flatMap((value) => {
            const asset = rec(value);
            return asset &&
              outputUrl(asset.url) &&
              typeof asset.mime === "string" &&
              /^((image|video)\/)[a-z0-9.+-]+$/i.test(asset.mime)
              ? [{ url: asset.url, mime: asset.mime }]
              : [];
          })
          .slice(0, 8);
        return [
          {
            id: row.id,
            createdAt: row.createdAt,
            draft,
            hasReference: row.hasReference === true,
            outputs,
          },
        ];
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function saveStudioHistory(
  entry: StudioHistoryEntry,
): StudioHistoryEntry[] {
  const rows = [
    entry,
    ...readStudioHistory().filter((row) => row.id !== entry.id),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20);
  try {
    webStorage("localStorage")?.setItem(
      STUDIO_HISTORY_KEY,
      JSON.stringify(
        rows.map((row) => ({
          id: row.id,
          createdAt: row.createdAt,
          draft: parseStudioDraft(JSON.stringify(row.draft)),
          hasReference: row.hasReference,
          outputs: row.outputs
            .filter((asset) => outputUrl(asset.url))
            .slice(0, 8),
        })),
      ),
    );
  } catch {
    // Storage may be full or disabled; the current result stays usable.
  }
  return readStudioHistory();
}

export function clearStudioHistory(): StudioHistoryEntry[] {
  try {
    webStorage("localStorage")?.removeItem(STUDIO_HISTORY_KEY);
  } catch {
    /* Storage disabled. */
  }
  return readStudioHistory();
}

/** Reference contents are deliberately absent; reuse starts in text mode. */
export function reuseStudioHistory(entry: StudioHistoryEntry): StudioDraft {
  return {
    ...entry.draft,
    mode: entry.draft.mediaType === "image" ? "text-to-image" : "text-to-video",
  };
}
