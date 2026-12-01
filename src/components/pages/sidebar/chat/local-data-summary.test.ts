import { expect, test } from "bun:test";
import { summarizeLocalData } from "./local-data-summary";
test("local data totals sum actual tables and leave unavailable values unknown", () => {
  expect(
    summarizeLocalData(undefined).every(
      (s) => s.count === null && s.bytes === null,
    ),
  ).toBe(true);
  const stats = summarizeLocalData([
    { table: "conversations", rows: 2, bytes: 100 },
    { table: "messages", rows: 4, bytes: 300 },
    { table: "media", rows: 1, bytes: 50 },
    { table: "tokenizers", rows: 100, bytes: 999 },
  ]);
  expect(stats.find((s) => s.key === "CHATS")).toEqual({
    key: "CHATS",
    count: 6,
    bytes: 400,
  });
  expect(stats.find((s) => s.key === "MEDIA")).toEqual({
    key: "MEDIA",
    count: 1,
    bytes: 50,
  });
});

test("missing size estimates stay unknown even when row counts are available", () => {
  expect(
    summarizeLocalData([
      { table: "characters", rows: 2, bytes: 0, sizeKnown: false },
    ]).find((s) => s.key === "LIBRARY"),
  ).toEqual({ key: "LIBRARY", count: 2, bytes: null });
});
