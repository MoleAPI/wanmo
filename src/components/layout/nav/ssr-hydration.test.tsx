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
import zh from "../../../../public/i18n/zh-CN.json";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroValueStrip } from "@/components/pages/navbar/home/hero-value-strip";
import { ModelGallerySection } from "@/components/pages/navbar/home/model-gallery-section";
import { queryKeys } from "@/lib/react-query/keys";
import { FooterFreeLink } from "./footer-free-link";

/*
 * React #418 on the home page (critic v2 P2). The server streams the page
 * segment after its prefetch resolves, so React renders the layout's footer
 * BEFORE the page's HydrationBoundary. A query the footer builds at that point
 * already exists when the boundary arrives, TanStack defers hydrating it to an
 * effect (never run on the server), and the page SSRs without its prefetched
 * data while the browser, which hydrates the boundary first, renders with it.
 *
 * renderToString walks the tree in order, so putting the footer piece FIRST
 * reproduces the server order exactly.
 */

const COUNTS = { models: 87, free: 0, paid: 87, vendors: 5 };

const catalogModel = (model_name: string, vendor: string) => ({
  model_name,
  vendor,
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 1,
  is_free: false,
  online: true,
  input_price: 3,
  output_price: 15,
  fixed_price: 0,
  is_fixed_price: false,
  chat: true,
  supported_endpoint_types: [],
});

// The home gallery reads the same prefetched browse catalog.
const BROWSE = {
  models: [
    catalogModel("claude-opus-5", "Anthropic"),
    catalogModel("gpt-image-2", "OpenAI"),
  ],
};

function pageState(): DehydratedState {
  const server = new QueryClient();
  server.setQueryData(queryKeys.pricingCounts(), COUNTS);
  server.setQueryData(queryKeys.pricingBrowse(), BROWSE);
  server.setQueryData(queryKeys.pricingCatalog(), BROWSE);
  return dehydrate(server);
}

function HeroCounts() {
  return (
    <>
      <HeroValueStrip />
      <HeroStatsGrid />
      <ModelGallerySection />
    </>
  );
}

function render(layoutChrome: ReactNode, state: DehydratedState) {
  return renderToString(
    <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
      <QueryClientProvider client={new QueryClient()}>
        {layoutChrome}
        <HydrationBoundary state={state}>
          <main>
            <HeroCounts />
          </main>
        </HydrationBoundary>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const main = (html: string) =>
  html.slice(html.indexOf("<main>"), html.indexOf("</main>"));

// What the browser renders while hydrating: the boundary is reached before any
// footer, so its queries are new and hydrate during render.
const clientFirstRender = () => main(render(null, pageState()));

function EagerCountsReader() {
  usePricingCountsQuery();
  return null;
}

describe("SSR hydration safety (React #418)", () => {
  test("the client's first render shows the prefetched counts", () => {
    const html = clientFirstRender();
    expect(html).toContain("87+");
    expect(html).toContain(">2<");
    expect(html).not.toContain("主流前沿模型");
    // The gallery renders on the server from the prefetched catalog.
    expect(html).toContain("claude-opus-5");
    expect(html).not.toContain("/images/models/gpt-image-2.webp");
  });

  test("control: layout chrome reading the query first breaks the server HTML", () => {
    // This is the bug: the server HTML says "主流前沿模型" while the client
    // says "87+ 前沿模型", so React throws #418. Kept as a guard on the
    // mechanism.
    const html = main(render(<EagerCountsReader />, pageState()));
    expect(html).toContain("主流前沿模型");
    expect(html).not.toBe(clientFirstRender());
  });

  test("the footer's free link no longer touches the query during SSR", () => {
    const html = render(
      <ul>
        <FooterFreeLink label="free" />
      </ul>,
      pageState(),
    );
    expect(main(html)).toBe(clientFirstRender());
    expect(html).toContain("<ul></ul>");
  });

  test("server output is deterministic across renders", () => {
    const a = render(<FooterFreeLink label="free" />, pageState());
    const b = render(<FooterFreeLink label="free" />, pageState());
    expect(a).toBe(b);
  });

  test("the footer mounts the free link through FooterFreeLink only", () => {
    const footer = readFileSync(join(import.meta.dir, "footer.tsx"), "utf8");
    expect(footer).toContain("<FooterFreeLink");
    expect(footer).not.toContain("usePricingCountsQuery");
    const link = readFileSync(
      join(import.meta.dir, "footer-free-link.tsx"),
      "utf8",
    );
    expect(link).toContain("hydrated ? <FreeLink");
  });

  test("home telemetry formats numbers with the page locale, not the runtime's", () => {
    const panel = readFileSync(
      join(import.meta.dir, "../../pages/navbar/home/stats-panel.tsx"),
      "utf8",
    );
    expect(panel).toContain("toLocaleString(locale)");
    expect(panel).not.toContain("toLocaleString()");
  });
});
