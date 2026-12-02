import type { StudioMediaType } from "./demo-manifest";

export const FAVORITES_KEY = "studio-favorites-v1";
export const FAVORITE_PROMPT_MAX = 4000;
const LIMIT = 50;
export type StudioFavorite = {
  id: string;
  title: string;
  prompt: string;
  mediaType: StudioMediaType;
  createdAt: number;
};

export function parseFavorites(raw: string | null): StudioFavorite[] {
  try {
    const rows: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(rows)) return [];
    const clean: StudioFavorite[] = [];
    for (const row of rows) {
      if (
        !row ||
        typeof row !== "object" ||
        typeof row.id !== "string" ||
        !row.id ||
        row.id.length > 128 ||
        typeof row.title !== "string" ||
        !row.title ||
        row.title.length > 160 ||
        typeof row.prompt !== "string" ||
        !row.prompt.trim() ||
        row.prompt.length > FAVORITE_PROMPT_MAX ||
        !["image", "video"].includes(row.mediaType) ||
        typeof row.createdAt !== "number" ||
        !Number.isFinite(row.createdAt) ||
        row.createdAt < 0
      )
        continue;
      if (
        clean.some(
          (entry) =>
            entry.id === row.id ||
            (entry.prompt === row.prompt && entry.mediaType === row.mediaType),
        )
      )
        continue;
      clean.push({
        id: row.id,
        title: row.title,
        prompt: row.prompt,
        mediaType: row.mediaType,
        createdAt: row.createdAt,
      });
    }
    return clean.sort((a, b) => b.createdAt - a.createdAt).slice(0, LIMIT);
  } catch {
    return [];
  }
}

export function addFavorite(entries: StudioFavorite[], entry: StudioFavorite) {
  const duplicate = entries.some(
    (item) =>
      item.id === entry.id ||
      (item.prompt === entry.prompt && item.mediaType === entry.mediaType),
  );
  const next = parseFavorites(JSON.stringify([entry, ...entries]));
  return { entries: next, evicted: !duplicate && entries.length >= LIMIT };
}

export function removeFavorite(entries: StudioFavorite[], id: string) {
  return entries.filter((entry) => entry.id !== id);
}

export function readFavorites(): StudioFavorite[] {
  try {
    return parseFavorites(window.localStorage.getItem(FAVORITES_KEY));
  } catch {
    return [];
  }
}

export function writeFavorites(entries: StudioFavorite[]): boolean {
  try {
    window.localStorage.setItem(
      FAVORITES_KEY,
      JSON.stringify(parseFavorites(JSON.stringify(entries))),
    );
    return true;
  } catch {
    return false;
  }
}
