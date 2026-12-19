import { expect, test } from "bun:test";

// Isolate authentication doubles from other route tests.
test("text drafts preserve validation, authentication and upstream boundaries", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    let signedIn = false, key = "test-key", calls = 0, cancelled = false, images;
    let upstream = () => Response.json({ choices: [{ message: { content: "draft" } }] });
    mock.module("@/server/billing/token/best-key.service", () => ({
      authedUpstreamHeaders: async () => signedIn ? {} : null,
      resolveBestKey: async () => key,
    }));
    mock.module("@/server/constants", () => ({ upstreamApiUrl: "https://gateway.example" }));
    globalThis.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://gateway.example/v1/chat/completions");
      assert.equal(options.redirect, "error");
      assert.ok(options.signal instanceof AbortSignal);
      assert.deepEqual(JSON.parse(options.body), {
        model: "text-mini",
        messages: [{ role: "system", content: "write" }, { role: "user", content: images ? [{ type: "text", text: "brief" }, ...images.map(url => ({ type: "image_url", image_url: { url } }))] : "brief" }],
        max_tokens: 1024, stream: false,
      });
      return upstream();
    };
    const { textRoute } = await import("./src/server/ai/text/route");
    const send = (extra = {}) => textRoute.handle(new Request("http://localhost/text/draft", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "text-mini", input: "brief", instructions: "write", ...extra }),
    }));
    assert.equal((await send()).status, 401);
    assert.equal(calls, 0);
    signedIn = true; key = null;
    assert.equal((await send()).status, 403);
    assert.equal(calls, 0);
    key = "test-key";
    for (const extra of [{ input: "" }, { model: "x".repeat(257) }, { input: "x".repeat(8001) }, { instructions: "x".repeat(1025) }]) {
      assert.equal((await send(extra)).status, 422);
    }
    assert.equal(calls, 0);
    for (const image of ["https://example.invalid/a.png", "http://example.invalid/a.png", "file:///image.png", "data:image/svg+xml;base64,AAAA", "data:image/png;base64,!!!!", "data:image/png;base64,"]) {
      assert.equal((await send({ images: [image] })).status, 400);
    }
    images = ["data:image/png;base64,AAAA", "data:image/webp;base64,AAAA"];
    assert.equal((await send({ images })).status, 200);
    images = undefined;
    const success = await send();
    assert.equal(success.status, 200);
    assert.deepEqual(await success.json(), { text: "draft" });
    assert.equal(success.headers.get("cache-control"), "no-store");
    // Unknown fields must never reach the upstream, whether rejected or stripped.
    const extra = await send({ unexpected: "private" });
    assert.ok([200, 422].includes(extra.status));
    upstream = () => new Response(new ReadableStream({ cancel() { cancelled = true; } }), {
      status: 429,
      headers: { "retry-after": "5", "x-ratelimit-remaining-tokens": "0", "x-private": "hidden" },
    });
    const failure = await send();
    assert.equal(failure.status, 429);
    assert.equal(cancelled, true);
    assert.equal(failure.headers.get("retry-after"), "5");
    assert.equal(failure.headers.get("x-ratelimit-remaining-tokens"), "0");
    assert.equal(failure.headers.get("x-private"), null);
    assert.equal(failure.headers.get("cache-control"), "no-store");
    assert.equal(await failure.text(), "");
    upstream = () => Response.json({ choices: [] });
    assert.equal((await send()).status, 502);
    `,
    ],
    { cwd: process.cwd(), stdout: "pipe", stderr: "pipe" },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
