import { expect, test } from "bun:test";

// Keep component mocks out of other tests in the same Bun process.
test("Turnstile registration and email binding flows", () => {
  const result = Bun.spawnSync(
    [process.execPath, "run", "test/fixtures/turnstile-forms.test.tsx"],
    {
      env: { ...process.env, TURNSTILE_FORM_FIXTURE: "1" },
      cwd: `${import.meta.dir}/..`,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain("Turnstile form checks passed");
}, 30_000);
