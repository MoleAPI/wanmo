import { expect, test } from "bun:test";

// The fixture mocks modules (translations on the server side, the status and
// contact hooks, the Turnstile widget), so it runs in its own Bun process.
test("enterprise page renders E01-E09 and the inquiry form behaves", () => {
  const result = Bun.spawnSync(
    [process.execPath, "run", "test/fixtures/enterprise-page.test.tsx"],
    {
      env: { ...process.env, ENTERPRISE_PAGE_FIXTURE: "1" },
      cwd: `${import.meta.dir}/..`,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain("Enterprise page checks passed");
}, 30_000);
