import { describe, expect, test } from "bun:test";
import {
  estimateDraftCost,
  responseText,
  runDraftQueue,
  type DraftRequest,
  type DraftResult,
} from "./text-batch";
import { parseTextDraft } from "./text-draft";

const request: DraftRequest = {
  model: "test",
  input: "draft",
  instructions: "write",
};
const jobs = Array.from({ length: 5 }, (_, index) => ({ index, request }));
test("chat completion text supports strings and text parts, excluding empty content", () => {
  const chat = (content: unknown) => ({ choices: [{ message: { content } }] });
  expect(responseText(chat("draft"))).toBe("draft");
  expect(
    responseText(
      chat([
        { type: "text", text: "one" },
        { type: "reasoning", text: "private" },
        { type: "text", text: "two" },
      ]),
    ),
  ).toBe("one\ntwo");
  for (const content of ["", "  ", [], null]) {
    expect(responseText(chat(content))).toBeNull();
  }
  expect(responseText({ choices: [] })).toBeNull();
  expect(responseText({ output_text: "draft" })).toBe("draft");
  expect(responseText({ output_text: "  ", output: [] })).toBeNull();
});
const ok = (requests?: number, tokens?: number) =>
  Response.json(
    { text: "a draft" },
    {
      headers: {
        ...(requests === undefined
          ? {}
          : { "x-ratelimit-remaining-requests": String(requests) }),
        ...(tokens === undefined
          ? {}
          : { "x-ratelimit-remaining-tokens": String(tokens) }),
      },
    },
  );

describe("Responses batch admission", () => {
  test("serial initial and unknown limits, bounded parallel only with known headroom", async () => {
    for (const [rpm, tpm, peak] of [
      [undefined, undefined, 1],
      [10, undefined, 1],
      [1, 50000, 1],
      [10, 50000, 2],
    ] as const) {
      let calls = 0,
        pending = 0,
        max = 0;
      await runDraftQueue(
        jobs,
        new AbortController().signal,
        () => {},
        async () => {
          const first = calls++ === 0;
          pending++;
          max = Math.max(max, pending);
          await Promise.resolve();
          if (first) expect(calls).toBe(1);
          pending--;
          return ok(rpm, tpm);
        },
        { current: 0 },
      );
      expect(calls).toBe(5);
      expect(max).toBe(peak);
    }
  });
  test("cancelling one queued draft leaves all siblings available", async () => {
    const cancelled = new AbortController();
    cancelled.abort();
    const results: DraftResult[] = [];
    let calls = 0;
    await runDraftQueue(
      jobs.map((job) => ({
        ...job,
        signal: job.index === 1 ? cancelled.signal : undefined,
      })),
      new AbortController().signal,
      (i, result) => {
        results[i] = result;
      },
      async () => {
        calls++;
        return ok();
      },
      { current: 0 },
    );
    expect(calls).toBe(4);
    expect(results.map((result) => result.state)).toEqual([
      "done",
      "cancelled",
      "done",
      "done",
      "done",
    ]);
  });
  test("exhausted RPM or TPM and retry-after stop admission for every remaining draft", async () => {
    for (const response of [
      ok(0, 10000),
      ok(12, 300),
      new Response(null, { status: 429, headers: { "retry-after": "120" } }),
    ]) {
      const results: DraftResult[] = [];
      let calls = 0;
      const start = Date.now();
      const cooldown = { current: 0 };
      await runDraftQueue(
        jobs,
        new AbortController().signal,
        (i, result) => {
          results[i] = result;
        },
        async () => {
          calls++;
          return response;
        },
        cooldown,
      );
      expect(calls).toBe(1);
      expect(results.map((r) => r.state)).toEqual([
        response.ok ? "done" : "limited",
        "limited",
        "limited",
        "limited",
        "limited",
      ]);
      expect(cooldown.current).toBeGreaterThanOrEqual(
        start + (response.ok ? 60 : 120) * 1000,
      );
      await runDraftQueue(
        [jobs[3]],
        new AbortController().signal,
        () => {},
        async () => {
          calls++;
          return ok();
        },
        cooldown,
      );
      expect(calls).toBe(1);
    }
  });
  test("failed drafts do not discard siblings and cancellation prevents queued work", async () => {
    const results: DraftResult[] = [];
    let calls = 0;
    const controller = new AbortController();
    await runDraftQueue(
      jobs,
      controller.signal,
      (i, result) => {
        results[i] = result;
      },
      async () => {
        calls++;
        if (calls === 1) return new Response(null, { status: 502 });
        if (calls === 3) controller.abort();
        return ok();
      },
      { current: 0 },
    );
    expect(calls).toBe(3);
    expect(results.map((r) => r.state)).toEqual([
      "failed",
      "done",
      "cancelled",
      "cancelled",
      "cancelled",
    ]);
  });
  test("only finished assistant text is returned, keeping provider errors and reasoning private", () => {
    const body = {
      output: [
        {
          type: "reasoning",
          content: [{ type: "output_text", text: "hidden" }],
        },
        {
          type: "message",
          content: [
            { type: "output_text", text: "one" },
            { type: "output_text", text: "two" },
          ],
        },
      ],
    };
    expect(responseText(body)).toBe("one\ntwo");
    expect(responseText({ ...body, status: "incomplete" })).toBeNull();
    expect(responseText({ output: [] })).toBeNull();
  });
  test("draft parameters survive a login round trip with bounded inputs and estimated cost", () => {
    const form = {
      prompt: "Brief",
      model: "test",
      scene: "SOCIAL",
      style: "STORY",
      length: "LONG",
      count: 5,
      sourceConvId: "conv",
      sourceMessageId: "message",
    };
    expect(parseTextDraft(JSON.parse(JSON.stringify(form)))).toEqual(form);
    expect(parseTextDraft({ ...form, count: 99 }).count).toBe(1);
    expect(
      parseTextDraft({ ...form, scene: "invalid", prompt: "x".repeat(9000) })
        .prompt,
    ).toHaveLength(8000);
    expect(
      estimateDraftCost({ kind: "tokens", input: 1, output: 2 }, request),
    ).toBe((3 + 2 * 1024) / 1e6);
    expect(estimateDraftCost({ kind: "unknown" }, request)).toBeNull();
  });
});
