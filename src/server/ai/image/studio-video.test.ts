import { expect, test } from "bun:test";

test("studio video batches preserve authentication and reference limits", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    let member = false, key = "test", calls = 0;
    mock.module("@/server/billing/token/best-key.service", () => ({ authedUpstreamHeaders: async () => member ? {} : null, resolveBestKey: async () => key }));
    mock.module("@/server/models/pricing/pricing.service", () => ({ getModelByName: async () => ({ model_name: "veo-3.1", type: "video", online: true }) }));
    mock.module("@/server/ai/chat/media/task.service", () => ({ submitVideoTask: async (key, model, prompt, group, image, options) => {
      calls++; assert.equal(key, "sk-test"); assert.equal(options.duration, 5); assert.equal(options.images.length, 2); assert.equal(image, options.images[0]); return { taskId: "task" };
    } }));
    const { studioVideoRoute } = await import("./src/server/ai/image/studio-video");
    const image = "data:image/png;base64,AAAA";
    const send = (extra = {}) => studioVideoRoute.handle(new Request("http://localhost/video-submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "veo-3.1", prompt: "film", references: [image, image], duration: 5, ...extra }) }));
    assert.equal((await send()).status, 401); member = true; key = null;
    assert.equal((await send()).status, 403); key = "test";
    assert.equal((await send({ references: ["https://example.invalid/image.png"] })).status, 422);
    assert.equal((await send({ references: [image, image, image, image] })).status, 400);
    assert.equal((await send({ duration: 7 })).status, 400);
    assert.equal(calls, 0); assert.equal((await send()).status, 200); assert.equal(calls, 1);
  `,
    ],
    { cwd: process.cwd(), stdout: "pipe", stderr: "pipe" },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
