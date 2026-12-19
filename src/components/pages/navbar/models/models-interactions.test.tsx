import { expect, test } from "bun:test";
import { createStore } from "jotai";
import { NextIntlClientProvider } from "next-intl";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import en from "../../../../../public/i18n/en.json";
import { INITIAL_MODELS_STATE, modelsStoreAtom } from "@/store/models-store";
import { discountedFilterState } from "@/hooks/ui/use-models-hook";
import type { StudioCatalogModel } from "@/lib/studio/studio-params";
import { bindModelsUrl } from "./models-url-sync";
import { ViewModeButtons } from "./filters/view-mode-toggle";
import { vendorCounts, VendorFilterGroup } from "./filters/filter-groups";

const discounted = {
  model_name: "sample-text",
  vendor: "Sample",
  type: "text",
  is_free: false,
  is_fixed_price: false,
  input_price: 1,
  output_price: 2,
  public_price: {
    tier: "default",
    ratio: 1,
    unit: "usd_per_million_tokens",
    rates: { input: 1, output: 2 },
    comparison: {
      kind: "provider_official",
      source_url: "https://example.com/pricing",
      source_checked_at: "2026-01-01T00:00:00Z",
      rates: { input: 2, output: 4 },
    },
  },
} as StudioCatalogModel;

test("discount activation falls back only for a modality conflict in a nonempty discounted catalog", () => {
  for (const outputModality of [
    "image",
    "video",
    "audio",
    "embeddings",
  ] as const) {
    const state = {
      ...INITIAL_MODELS_STATE,
      outputModality,
      search: "keep",
      selectedVendors: ["Sample"],
    };
    expect(discountedFilterState(state, [discounted], true)).toMatchObject({
      discountedOnly: true,
      outputModality: "all",
      search: "keep",
      selectedVendors: ["Sample"],
    });
    expect(discountedFilterState(state, [], true).outputModality).toBe(
      outputModality,
    );
    expect(
      discountedFilterState(state, [discounted], false).outputModality,
    ).toBe(outputModality);
    expect(
      discountedFilterState(
        state,
        [
          {
            ...discounted,
            type:
              outputModality === "embeddings" ? "embedding" : outputModality,
          },
        ],
        true,
      ).outputModality,
    ).toBe(outputModality);
  }
});

test("URL initialization is synchronous and history cannot replay stale seeds or write back in a loop", async () => {
  const store = createStore();
  let location = new URL(
    "https://example.com/en/models?modality=image&campaign=sample#catalog",
  );
  const listeners = new Set<() => void>();
  let writes = 0;
  const browser = {
    get location() {
      return location;
    },
    history: {
      state: { sample: true },
      replaceState(state: unknown, _title: string, url: string) {
        expect(state).toEqual({ sample: true });
        writes++;
        location = new URL(url);
      },
    },
    addEventListener(_event: string, listener: () => void) {
      listeners.add(listener);
    },
    removeEventListener(_event: string, listener: () => void) {
      listeners.delete(listener);
    },
  } as unknown as Parameters<typeof bindModelsUrl>[1];
  const sync = bindModelsUrl(store, browser);
  expect(store.get(modelsStoreAtom).outputModality).toBe("image");
  store.set(
    modelsStoreAtom,
    discountedFilterState(store.get(modelsStoreAtom), [discounted], true),
  );
  await Promise.resolve();
  sync.read();
  expect(store.get(modelsStoreAtom).discountedOnly).toBe(true);
  expect(location.searchParams.get("discounted")).toBe("true");
  expect(location.searchParams.get("campaign")).toBe("sample");
  expect(location.hash).toBe("#catalog");
  expect(writes).toBe(1);
  for (const query of [
    "?view=list&campaign=sample",
    "?discounted=true&view=table",
    "",
  ]) {
    location = new URL("https://example.com/en/models" + query);
    for (const listener of listeners) listener();
    sync.read();
    expect(store.get(modelsStoreAtom).discountedOnly).toBe(
      query.includes("discounted=true"),
    );
    expect(store.get(modelsStoreAtom).viewMode).toBe(
      query.includes("view=list")
        ? "list"
        : query.includes("view=table")
          ? "table"
          : "auto",
    );
    expect(writes).toBe(1);
  }
  sync.dispose();
  expect(listeners.size).toBe(0);
  store.set(modelsStoreAtom, {
    ...store.get(modelsStoreAtom),
    search: "after-dispose",
  });
  expect(writes).toBe(1);
});

const render = (node: React.ReactNode) =>
  renderToString(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );

test("responsive automatic view exposes one pressed choice per CSS breakpoint; explicit choices stay selected", () => {
  const auto = render(<ViewModeButtons value="auto" onChange={() => {}} />);
  expect(auto).toContain('class="hidden md:block"');
  expect(auto).toContain('class="md:hidden"');
  expect(auto.match(/aria-pressed="true"/g)).toHaveLength(2);
  for (const value of ["list", "table"] as const) {
    const html = render(<ViewModeButtons value={value} onChange={() => {}} />);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  }
});

test("vendors sort by catalog counts, remain accessible, and precede the other sidebar groups", () => {
  const models = [
    { vendor: "Beta" },
    { vendor: "Alpha" },
    { vendor: "Beta" },
    { vendor: "Gamma" },
  ];
  expect(vendorCounts(models)).toEqual([
    ["Beta", 2],
    ["Alpha", 1],
    ["Gamma", 1],
  ]);
  const html = render(
    <VendorFilterGroup models={models} value={["Beta"]} onChange={() => {}} />,
  );
  expect(html).toContain("max-h-72 overflow-y-auto");
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain("tabular-nums");
  const source = readFileSync(
    join(import.meta.dir, "filters/models-filter-sidebar.tsx"),
    "utf8",
  );
  expect(source.indexOf("<VendorFilterGroup")).toBeLessThan(
    source.indexOf("<PricingGroup"),
  );
  expect(source).toContain("onDiscountedOnlyChange={setDiscountedOnly}");
});

test("table branch adds no scroll wrapper and multimodal output hides ineffective view controls", () => {
  const page = readFileSync(join(import.meta.dir, "models-page.tsx"), "utf8");
  expect(page).not.toContain(
    '<div className="overflow-x-auto">{renderTable()}</div>',
  );
  expect(page).toMatch(/m.viewMode === "table" \? \(\s*renderTable\(\)/);
  const toggle = readFileSync(
    join(import.meta.dir, "filters/view-mode-toggle.tsx"),
    "utf8",
  );
  expect(toggle).toContain("if (isMultimodalModality(modality)) return null");
  expect(toggle).toContain("onChange={setViewMode}");
});

test("shared discount control scrolls only on activation beyond the list and honors reduced motion", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    import { Provider, createStore } from "jotai";
    const { window } = parseHTML("<html><body><div id='root'></div><div data-tour='models-list'></div></body></html>");
    Object.assign(globalThis, {window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true});
    let listTop = 10, reduced = false, calls = [], toggle;
    window.location = new URL("https://example.com/en/models");
    window.scrollY = 200;
    window.matchMedia = () => ({matches: reduced});
    window.scrollTo = options => calls.push(options);
    document.querySelector('[data-tour="models-list"]').getBoundingClientRect = () => ({top: listTop});
    mock.module("@/hooks/models/pricing-hook", () => ({usePricingBrowseQuery: () => {throw new Error("Unexpected catalog request");}}));
    mock.module("@/hooks/models/rankings-hook", () => ({useRankingsQuery: () => {throw new Error("Unexpected ranking request");}}));
    const { useDiscountedFilter } = await import("./src/hooks/ui/use-models-hook");
    const { modelsStoreAtom } = await import("./src/store/models-store");
    const store = createStore();
    function Control() { toggle = useDiscountedFilter([]); return null; }
    const root = createRoot(document.getElementById("root"));
    await act(async () => root.render(React.createElement(Provider, {store}, React.createElement(Control))));
    await act(async () => toggle(true)); assert.equal(calls.length, 0);
    assert.equal(store.get(modelsStoreAtom).discountedOnly, true);
    listTop = -20;
    await act(async () => toggle(true)); assert.equal(calls.length, 0);
    await act(async () => toggle(false)); assert.equal(calls.length, 0);
    await act(async () => toggle(true)); assert.deepEqual(calls.pop(), {top: 84, behavior: "smooth"});
    await act(async () => toggle(false)); reduced = true;
    await act(async () => toggle(true)); assert.deepEqual(calls.pop(), {top: 84, behavior: "instant"});
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env, timeout: 15000 },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
