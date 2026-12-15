import { describe, expect, it } from "bun:test";
import { parsePlanChecklist } from "./plan-checklist";

describe("parsePlanChecklist", () => {
  it("parses a dash task list with done and open steps", () => {
    expect(
      parsePlanChecklist(
        "Plan:\n- [x] Search docs\n- [ ] Write code\n- [ ] Test",
      ),
    ).toEqual([
      { text: "Search docs", done: true },
      { text: "Write code", done: false },
      { text: "Test", done: false },
    ]);
  });

  it("accepts numbered items, other bullets and an uppercase X", () => {
    expect(
      parsePlanChecklist("1. [X] one\n2) [ ] two\n* [ ] three\n+ [x] four"),
    ).toEqual([
      { text: "one", done: true },
      { text: "two", done: false },
      { text: "three", done: false },
      { text: "four", done: true },
    ]);
  });

  it("returns the latest restated plan", () => {
    const md = [
      "- [ ] a",
      "- [ ] b",
      "",
      "Working on it.",
      "",
      "- [x] a",
      "- [ ] b",
    ].join("\n");
    expect(parsePlanChecklist(md)).toEqual([
      { text: "a", done: true },
      { text: "b", done: false },
    ]);
  });

  it("keeps a loose list with blank lines between items together", () => {
    expect(parsePlanChecklist("- [x] a\n\n- [ ] b")).toHaveLength(2);
  });

  it("skips a later single-item list in favour of a real plan", () => {
    expect(parsePlanChecklist("- [ ] a\n- [ ] b\n\nNote:\n- [x] lone")).toEqual(
      [
        { text: "a", done: false },
        { text: "b", done: false },
      ],
    );
  });

  it("ignores task lists inside code fences", () => {
    expect(
      parsePlanChecklist("```md\n- [ ] a\n- [ ] b\n```\nNo plan here."),
    ).toBeNull();
  });

  it("strips inline markdown from step text", () => {
    expect(
      parsePlanChecklist("- [x] ~~**Fetch** the `page`~~\n- [ ] __Summarize__"),
    ).toEqual([
      { text: "Fetch the page", done: true },
      { text: "Summarize", done: false },
    ]);
  });

  it("returns null for plain bullets, prose or a single task", () => {
    expect(parsePlanChecklist("- a\n- b")).toBeNull();
    expect(parsePlanChecklist("Just an answer.")).toBeNull();
    expect(parsePlanChecklist("- [ ] only one")).toBeNull();
    expect(parsePlanChecklist("")).toBeNull();
  });

  it("drops empty task text", () => {
    expect(parsePlanChecklist("- [ ]  \n- [ ] a\n- [x] b")).toEqual([
      { text: "a", done: false },
      { text: "b", done: true },
    ]);
  });
});
