import { expect, test } from "bun:test";

test("pricing keeps the available data when one gateway request fails", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
    import assert from "node:assert/strict";
    process.env.SESSION_SECRET = crypto.randomUUID();
    const { getPlansData } = await import("./src/lib/api/page-data");
    for (const failPlans of [true, false]) {
      globalThis.fetch = async url => {
        const plans = String(url).endsWith("/subscription/plans");
        if (plans === failPlans) return new Response(null, {status: 503});
        return Response.json({success: true, data: plans ? [{id: 1}] : {min_topup: 5}});
      };
      assert.deepEqual(await getPlansData(), failPlans ? [[], {min_topup: 5}] : [[{id: 1}], null]);
    }
    `,
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}, 30000);
