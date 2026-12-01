import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { WorkspaceSidebarHeader } from "@/components/pages/sidebar/chat/sidebar/workspace-header";
import { queryKeys } from "@/lib/react-query/keys";
import {
  ChatMockView,
  DEFAULT_MOCK_STATE,
  type MockData,
} from "./chat-mock-view";
import { QuickConnectCard } from "./quick-connect-card";
import { StatsPanel } from "./stats-panel";

/*
 * Spec v2.5 server renders. "Hydration parity" here means the same markup
 * from two independent renders of the same props and prefetched state: the
 * client's first render repeats exactly what the server printed, so React
 * has nothing to patch (#418). None of these components reads the browser
 * (window, location, storage) during render.
 */

const TRILLION = {
  token_used: 2_133_666_907_763,
  count: 40_787_109,
  avg_tpm: 4_837_314,
};

function statsState(stats: typeof TRILLION): DehydratedState {
  const server = new QueryClient();
  server.setQueryData(queryKeys.statsHistory(), stats);
  return dehydrate(server);
}

function render(
  page: ReactNode,
  opts: { state?: DehydratedState; locale?: string } = {},
) {
  const locale = opts.locale ?? "en";
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "zh-CN" ? zh : en}
      timeZone="UTC"
    >
      <QueryClientProvider client={new QueryClient()}>
        <HydrationBoundary state={opts.state ?? dehydrate(new QueryClient())}>
          <main>{page}</main>
        </HydrationBoundary>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const plain = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** The class attribute of the element whose text is exactly `text`. */
const classOf = (html: string, text: string) =>
  html.match(
    new RegExp(`class="([^"]*)"[^>]*>${text.replace(/[.,]/g, "\\$&")}<`),
  )?.[1] ?? "";

describe("v2.5 item 1: trillion-scale live card", () => {
  test("every digit renders, one line, a stepped-down size, never truncated", () => {
    const html = render(<StatsPanel />, { state: statsState(TRILLION) });
    const tokens = classOf(html, "2,133,666,907,763");
    const requests = classOf(html, "40,787,109");
    const tpm = classOf(html, "4,837,314");
    expect(tokens).toContain("text-xl sm:text-2xl lg:text-3xl");
    expect(requests).toContain("text-lg sm:text-xl");
    expect(tpm).toContain("text-xl sm:text-2xl");
    for (const cls of [tokens, requests, tpm]) {
      expect(cls).toContain("whitespace-nowrap");
      expect(cls).toContain("tabular-nums");
      expect(cls).not.toContain("truncate");
    }
  });

  test("Indian grouping (19 chars) takes the smallest headline step", () => {
    const html = render(<StatsPanel />, {
      state: statsState(TRILLION),
      locale: "hi",
    });
    const formatted = TRILLION.token_used.toLocaleString("hi");
    expect([...formatted].length).toBeGreaterThan(17);
    expect(classOf(html, formatted)).toContain(
      "text-lg sm:text-xl lg:text-2xl",
    );
  });

  test("compact paddings, no fixed oversized headline", () => {
    const html = render(<StatsPanel />, { state: statsState(TRILLION) });
    expect(html).toContain("px-5 py-4 sm:px-6 sm:py-5");
    expect(html).not.toContain("pt-6 pb-7");
    expect(html).not.toContain("xl:text-5xl");
  });

  test("hydration parity, en and zh-CN", () => {
    for (const locale of ["en", "zh-CN"]) {
      const state = statsState(TRILLION);
      expect(render(<StatsPanel />, { state, locale })).toBe(
        render(<StatsPanel />, { state, locale }),
      );
    }
  });
});

describe("v2.5 item 4: Quick Connect follows the served host", () => {
  test("staging.example.com prints staging.example.com/llms.txt", () => {
    const html = render(
      <QuickConnectCard siteOrigin="https://staging.example.com" />,
    );
    expect(plain(html)).toContain(
      "Read https://staging.example.com/llms.txt and set up Wanmo",
    );
    expect(html).not.toContain("https://wanmo.ai/llms.txt");
  });

  test("wanmo.ai prints wanmo.ai/llms.txt, a trailing slash never doubles", () => {
    const html = render(<QuickConnectCard siteOrigin="https://wanmo.ai/" />);
    expect(plain(html)).toContain("Read https://wanmo.ai/llms.txt");
    expect(html).not.toContain("wanmo.ai//llms.txt");
  });

  test("zh-CN prompt carries the same origin", () => {
    const html = render(
      <QuickConnectCard siteOrigin="https://staging.example.com" />,
      { locale: "zh-CN" },
    );
    expect(plain(html)).toContain("阅读 https://staging.example.com/llms.txt");
  });

  test("hydration parity: the prop is the only origin input", () => {
    const a = render(<QuickConnectCard siteOrigin="https://staging.example.com" />);
    expect(
      render(<QuickConnectCard siteOrigin="https://staging.example.com" />),
    ).toBe(a);
    const source = readFileSync(
      join(import.meta.dir, "quick-connect-card.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/window\.|location\.|document\./);
  });

  test("server sections resolve the origin from the request, not env", () => {
    const read = (name: string) =>
      readFileSync(join(import.meta.dir, name), "utf8");
    const banner = read("integration-banner.tsx");
    expect(banner).toContain(
      "const siteOrigin = await getRequestSiteOrigin();",
    );
    expect(banner).toContain("<QuickConnectCard siteOrigin={siteOrigin} />");
    const code = read("code-section.tsx");
    expect(code).toContain("siteOrigin: await getRequestSiteOrigin(),");
    expect(code).not.toContain("siteOrigin: env.siteOrigin");
    const docs = join(import.meta.dir, "../../docs");
    for (const file of [
      join(docs, "setup-guide-template.tsx"),
      join(docs, "cli/claude-code/claude-code-content.tsx"),
      join(import.meta.dir, "../../blog/guide-article.tsx"),
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("await getRequestSiteOrigin()");
      expect(source).toMatch(/setupPromptValues\([\s\S]*?siteOrigin,?\s*\)/);
    }
  });
});

describe("v2.5 item 5: legible top-left text", () => {
  const data: MockData = {
    convs: [
      {
        vendor: "openai",
        label: "Refactor the parser",
        message: "m",
        demoUser: "u",
        demoAi: "a",
        tokens: "64 in · 128 out",
      },
    ],
    models: [{ vendor: "anthropic", name: "claude-opus-5" }],
    menu: [{ icon: "database", label: "Lorebooks" }],
    dialogs: [{ title: "Lorebooks", rows: [{ name: "n", sub: "s" }] }],
    newChat: { title: "t", demoUser: "u", demoAi: "a", tokens: "x" },
    strings: {
      newChat: "New Chat",
      badge: "Agent",
      input: "Message",
      tokens: "64 in · 128 out",
      menuLabel: "Menu",
      newChatEmpty: "Start",
    },
  };

  test("home workspace preview: brand, New Chat and the model pill are text-sm or larger", () => {
    const html = renderToString(
      <ChatMockView data={data} state={DEFAULT_MOCK_STATE} />,
    );
    expect(html).toContain("wanmo-brand-wordmark");
    expect(html).toMatch(/wanmo-brand-wordmark[^"]*text-base font-semibold/);
    expect(classOf(html, "New Chat")).toContain("text-sm");
    expect(classOf(html, "Refactor the parser")).toContain("text-sm");
    expect(classOf(html, "claude-opus-5")).toContain("text-sm font-semibold");
    expect(classOf(html, "Agent")).toContain("text-sm");
    for (const text of ["New Chat", "claude-opus-5", "Agent"])
      expect(classOf(html, text)).not.toContain("text-xs");
    expect(
      renderToString(<ChatMockView data={data} state={DEFAULT_MOCK_STATE} />),
    ).toBe(html);
  });

  test("/chat sidebar: Agent title text-base, links text-sm in near-foreground ink", () => {
    const html = render(<WorkspaceSidebarHeader />);
    expect(classOf(html, "Agent")).toContain(
      "text-foreground text-base leading-snug font-semibold",
    );
    expect(html).toContain(
      "text-foreground/80 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm",
    );
    expect(html).not.toContain("text-xs");
    expect(render(<WorkspaceSidebarHeader />)).toBe(html);
  });

  test("/chat header: the active model label is text-sm, no --mx-/--wm- tokens in /chat", () => {
    const root = join(import.meta.dir, "../../../..");
    const selector = readFileSync(
      join(root, "components/elements/model/model-selector.tsx"),
      "utf8",
    );
    const trigger = selector.slice(
      selector.indexOf('data-testid="model-selector-trigger"'),
    );
    expect(trigger.slice(0, trigger.indexOf(">"))).toContain(
      "text-foreground flex h-8 w-full items-center justify-between rounded-md border px-3 text-sm font-medium",
    );
    for (const file of [
      "components/pages/sidebar/chat/sidebar/workspace-header.tsx",
      "components/pages/sidebar/chat/chat-elements.tsx",
    ]) {
      const source = readFileSync(join(root, file), "utf8");
      expect(source).not.toMatch(/--(mx|wm)-/);
    }
  });
});
