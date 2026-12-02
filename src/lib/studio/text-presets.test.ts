import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { parseTextDraft } from "./text-draft";
import {
  TEXT_PRESETS,
  TEXT_HISTORY_KEY,
  filterTextPresets,
  readTextHistory,
  saveTextHistory,
  deleteTextHistory,
  clearTextHistory,
  type TextHistoryEntry,
} from "./text-presets";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
};
const entry = (id: number): TextHistoryEntry => ({
  id: String(id),
  createdAt: id + 1,
  draft: parseTextDraft({
    prompt: "Write a release brief",
    model: "text-model",
  }),
  outputs: ["A synthetic release brief."],
});

describe("text presets", () => {
  test("eight unique templates cover the available formats and filter by scene", () => {
    expect(TEXT_PRESETS).toHaveLength(8);
    expect(new Set(TEXT_PRESETS.map((row) => row.id)).size).toBe(8);
    expect(filterTextPresets("all")).toHaveLength(8);
    expect(filterTextPresets("EMAIL").map((row) => row.id)).toEqual([
      "LAUNCH",
      "REPLY",
    ]);
    expect(filterTextPresets("SOCIAL")[0].id).toBe("SOCIAL");
  });
  test("all eighteen locales contain complete, valid template messages", () => {
    const directory = join(import.meta.dir, "../../../public/i18n");
    const files = readdirSync(directory).filter((file) =>
      file.endsWith(".json"),
    );
    expect(files).toHaveLength(18);
    for (const file of files) {
      const messages = JSON.parse(readFileSync(join(directory, file), "utf8"))
        .STUDIO.TEXT_PRESETS;
      for (const row of TEXT_PRESETS)
        for (const key of ["TITLE", "PROMPT"]) {
          const text = messages[row.id][key];
          expect(typeof text).toBe("string");
          expect(text.length).toBeGreaterThan(3);
          expect(
            () => new IntlMessageFormat(text, file.slice(0, -5)),
          ).not.toThrow();
        }
    }
  });
});

describe("local text history", () => {
  test("writes, preserves inputs, deduplicates and keeps the latest twenty", () => {
    const storage = memory();
    for (let id = 0; id < 25; id++)
      expect(saveTextHistory(entry(id), storage)).not.toBeNull();
    const rows = readTextHistory(storage);
    expect(rows).toHaveLength(20);
    expect(rows[0]).toEqual(entry(24));
    expect(rows.at(-1)?.id).toBe("5");
    saveTextHistory(entry(24), storage);
    expect(readTextHistory(storage)).toHaveLength(20);
  });
  test("damaged, oversized and invalid data fall back safely", () => {
    const storage = memory();
    for (const raw of [
      "{",
      "null",
      "{}",
      "x".repeat(1_000_001),
      '[{"id":1}]',
    ]) {
      storage.setItem(TEXT_HISTORY_KEY, raw);
      expect(readTextHistory(storage)).toEqual([]);
    }
    expect(saveTextHistory({ ...entry(1), outputs: [] }, storage)).toBeNull();
    saveTextHistory({ ...entry(1), outputs: ["a".repeat(30_000)] }, storage);
    expect(readTextHistory(storage)[0].outputs[0]).toHaveLength(20_000);
  });
  test("bounds multibyte history size and rejects invalid timestamps", () => {
    const storage = memory();
    for (let id = 0; id < 20; id++)
      saveTextHistory(
        {
          ...entry(id),
          outputs: Array.from({ length: 5 }, () => "字".repeat(20_000)),
        },
        storage,
      );
    expect(
      new TextEncoder().encode(storage.getItem(TEXT_HISTORY_KEY)!).length,
    ).toBeLessThanOrEqual(1_000_000);
    expect(readTextHistory(storage).length).toBeGreaterThan(0);
    expect(
      saveTextHistory({ ...entry(1), createdAt: Number.MAX_VALUE }, storage),
    ).toBeNull();
  });
  test("deletes one record and clears history", () => {
    const storage = memory();
    saveTextHistory(entry(1), storage);
    saveTextHistory(entry(2), storage);
    expect(deleteTextHistory("1", storage)?.map((row) => row.id)).toEqual([
      "2",
    ]);
    expect(clearTextHistory(storage)).toBe(true);
    expect(storage.getItem(TEXT_HISTORY_KEY)).toBeNull();
  });
  test("storage errors preserve a usable form", () => {
    const storage = {
      getItem() {
        throw Error();
      },
      setItem() {
        throw Error();
      },
      removeItem() {
        throw Error();
      },
    };
    expect(readTextHistory(storage)).toEqual([]);
    expect(saveTextHistory(entry(1), storage)).toBeNull();
    expect(deleteTextHistory("1", storage)).toBeNull();
    expect(clearTextHistory(storage)).toBe(false);
  });
});
