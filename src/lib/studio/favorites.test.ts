import { expect, test } from "bun:test";
import {
  addFavorite,
  parseFavorites,
  removeFavorite,
  type StudioFavorite,
} from "./favorites";
const entry = (n: number): StudioFavorite => ({
  id: `${n}`,
  title: "Prompt",
  prompt: `Prompt ${n}`,
  mediaType: "image",
  createdAt: n,
});
test("favorites cap at fifty and evict the oldest", () => {
  const entries = Array.from({ length: 50 }, (_, n) => entry(n));
  const added = addFavorite(entries, entry(50));
  expect(added.evicted).toBe(true);
  expect(added.entries).toHaveLength(50);
  expect(added.entries.some((item) => item.id === "0")).toBe(false);
});
test("favorites deduplicate ids and prompt plus media type", () => {
  expect(addFavorite([entry(1)], entry(1)).entries).toHaveLength(1);
  expect(
    addFavorite([entry(1)], { ...entry(1), id: "other" }).entries,
  ).toHaveLength(1);
});
test("favorites ignore corrupt rows and keep only allowed fields", () => {
  expect(parseFavorites("broken")).toEqual([]);
  expect(parseFavorites("{} ")).toEqual([]);
  const valid = entry(1);
  expect(
    parseFavorites(
      JSON.stringify([
        null,
        {},
        { ...valid, prompt: "x".repeat(4001) },
        { ...valid, createdAt: -1 },
        { ...valid, secret: "discard" },
      ]),
    ),
  ).toEqual([valid]);
});
test("favorite deletion keeps the other entries", () => {
  expect(removeFavorite([entry(1), entry(2)], "1")).toEqual([entry(2)]);
  expect(removeFavorite([entry(1)], "absent")).toEqual([entry(1)]);
});
