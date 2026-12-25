import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import zh from "../../../../../public/i18n/zh-CN.json";
import { queryKeys } from "@/lib/react-query/keys";
import { Dashboard } from "./dashboard";

function render(requests: number, quota: number, plan = false) {
  const client = new QueryClient();
  client.setQueryData(queryKeys.auth(), {
    id: 1,
    request_count: requests,
    quota,
  });
  client.setQueryData(queryKeys.subscriptionSelf(), {
    subscriptions: plan ? [{ subscription: { status: "active" } }] : [],
  });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="zh-CN" timeZone="UTC" messages={zh}>
        <Dashboard />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

test("chat and setup are separate, and returning users see usage first", () => {
  const first = render(0, 500000);
  expect(first).toContain('href="/zh-CN/chat"');
  expect(first).toContain(zh.CONSOLE.CONNECT);
  for (const tab of Object.values(zh.DASHBOARD.SECTION))
    expect(first).toContain(tab);
  expect(first).toContain("/docs/integrations/cc-switch");
  expect(first).toContain("/docs/integrations/cherry-studio");
  expect(first).not.toContain(zh.CONSOLE.PREPARE);
  expect(first).not.toContain(zh.STARTER.SPENT);
  const returning = render(1, 500000);
  expect(returning).toContain(zh.STARTER.SPENT);
  expect(returning).not.toContain(zh.STARTER.TITLE);
  expect(returning).toContain('href="/zh-CN/logs"');
});

test("an active subscription remains reachable with an empty wallet", () => {
  expect(render(1, 0)).toContain(zh.CONSOLE.EMPTY);
  const plan = render(1, 0, true);
  expect(plan).not.toContain(zh.CONSOLE.EMPTY);
  expect(plan).toContain('href="/zh-CN/billing#subscription"');
});
