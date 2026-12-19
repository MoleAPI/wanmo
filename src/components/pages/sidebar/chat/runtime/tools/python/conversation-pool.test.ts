import { describe, expect, test } from "bun:test";
import { ConversationPool } from "./conversation-pool";
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
describe("conversation sandbox pool", () => {
  test("serializes one conversation while running others in parallel", async () => {
    const pool = new ConversationPool(
      () => ({}),
      () => {},
    );
    const gate = deferred();
    const events: string[] = [];
    const first = pool.run("a", async () => {
      events.push("a1");
      await gate.promise;
      events.push("a1-end");
    });
    const second = pool.run("a", async () => {
      events.push("a2");
    });
    await pool.run("b", async () => {
      events.push("b");
    });
    expect(events).toEqual(["a1", "b"]);
    gate.resolve();
    await Promise.all([first, second]);
    expect(events).toEqual(["a1", "b", "a1-end", "a2"]);
  });
  test("keeps three slots and evicts the least recently used idle interpreter", async () => {
    let seq = 0;
    const removed: number[] = [];
    const pool = new ConversationPool(
      () => ++seq,
      (value) => removed.push(value),
    );
    for (const id of ["a", "b", "c", "a", "d"])
      await pool.run(id, async (value) => value);
    expect([...pool.slots.keys()]).toEqual(["a", "c", "d"]);
    expect(removed).toEqual([2]);
  });
  test("waits instead of evicting a busy interpreter", async () => {
    const pool = new ConversationPool(
      () => ({}),
      () => {},
    );
    const gate = deferred();
    const running = ["a", "b", "c"].map((id) =>
      pool.run(id, async () => gate.promise),
    );
    let started = false;
    const fourth = pool.run("d", async () => {
      started = true;
    });
    await Promise.resolve();
    expect(started).toBe(false);
    expect(pool.slots.size).toBe(3);
    gate.resolve();
    await Promise.all([...running, fourth]);
    expect(started).toBe(true);
    expect(pool.slots.size).toBe(3);
  });
  test("deletion waits for queued writes and removes the conversation slot", async () => {
    const pool = new ConversationPool(
      () => ({}),
      () => {},
    );
    const gate = deferred();
    const running = pool.run("a", async () => gate.promise);
    const removing = pool.remove("a");
    await expect(pool.run("a", async () => {})).rejects.toThrow(
      "being deleted",
    );
    gate.resolve();
    await running;
    await removing;
    expect(pool.slots.has("a")).toBe(false);
  });
});
