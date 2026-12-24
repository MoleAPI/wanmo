import { expect, test } from "bun:test";
import { logsCsv } from "./export";
const row =
  JSON.stringify({
    created_at: 1,
    type: 2,
    token_name: '=sum("x")',
    model_name: "a,b",
    prompt_tokens: 100,
    completion_tokens: 3,
    other: JSON.stringify({ cache_tokens: 40 }),
    quota: 500000,
  }) + "\n";
const end = JSON.stringify({ success: true, data: { count: 1 } });
test("export preserves metered counts and escapes spreadsheet formulas", async () => {
  const blob = await logsCsv(new Response(row + end));
  const csv = await blob.text();
  expect(csv).toContain('"a,b","\'=sum(""x"")"');
  expect(csv).toContain('"100","3","40","0","1"');
});
test("truncated and rejected exports never become files", async () => {
  for (const data of [
    row,
    end,
    row + '{"success":false}',
    row + end + "\n" + row,
  ])
    await expect(logsCsv(new Response(data))).rejects.toThrow();
});

test("export uses the caller's log endpoint and retains only list filters", async () => {
  process.env.SESSION_SECRET ||= "export-fixture-".repeat(3);
  const previous = globalThis.fetch;
  const { logsRoute } = await import("@/server/ops/logs/route");
  let seen: URL | undefined;
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0]) => {
      seen = new URL(String(input));
      return new Response(row + end);
    },
    previous,
  );
  try {
    const result = await logsRoute.handle(
      new Request(
        "https://example.com/logs/export?model_name=a%26b&p=2&page_size=10&all_users=true&user_id=9&start_timestamp=1",
      ),
    );
    expect(seen?.pathname).toEqual("/api/log/self/export");
    expect(Object.fromEntries(seen!.searchParams)).toEqual({
      model_name: "a&b",
      start_timestamp: "1",
    });
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(await result.text()).toBe(row + end);
  } finally {
    globalThis.fetch = previous;
  }
});
