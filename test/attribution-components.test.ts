import { expect, test } from "bun:test";

// Keep component mocks out of other tests in the same Bun process.
test("attribution capture, auth passthrough and funnel events in components", () => {
  const result = Bun.spawnSync(
    [process.execPath, "run", "test/fixtures/attribution-components.test.tsx"],
    {
      env: { ...process.env, ATTRIBUTION_COMPONENT_FIXTURE: "1" },
      cwd: `${import.meta.dir}/..`,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain(
    "Attribution component checks passed",
  );
}, 30_000);
