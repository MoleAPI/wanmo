import { expect, test } from "bun:test";

// Query and server mocks stay in a child process, away from the full suite.
test("description precedence, distilled surfaces and real-data disclosure", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import { readFileSync } from "node:fs";
    import React from "react";
    import { renderToStaticMarkup } from "react-dom/server";
    import { createTranslator, NextIntlClientProvider } from "next-intl";
    import { parseHTML } from "linkedom";
    mock.module("server-only", () => ({}));
    const {resolveModelDescription, getModelDescription} = await import("@/data/model-descriptions");
    const original = {model_name: "claude-opus-4-6", description: "Gateway English"};
    for (const description of [undefined, null, "", " \\n\\t"]) {
      assert.equal(resolveModelDescription({...original, description, description_i18n: {de: "Gateway Deutsch"}}, "de", {[original.model_name]: "Lokal Deutsch"}).text, "");
    }
    assert.deepEqual(resolveModelDescription({...original, description_i18n: {de: "Gateway Deutsch"}}, "de", {[original.model_name]: "Lokal Deutsch"}), {text: "Gateway Deutsch"});
    for (const description_i18n of [undefined, null, [], "invalid", {de: 42}, {de: "  "}]) {
      assert.deepEqual(resolveModelDescription({...original, description_i18n}, "de", {[original.model_name]: "Lokal Deutsch"}), {text: "Lokal Deutsch"});
    }
    assert.deepEqual(resolveModelDescription(original, "de", {}), {text: "Gateway English", lang: "en"});
    assert.deepEqual(resolveModelDescription(original, "en", {}), {text: "Gateway English"});
    assert.equal(resolveModelDescription({...original, model_name: "constructor"}, "de", {}).text, "Gateway English");
    assert((await getModelDescription(original, "en")).text.startsWith("Claude Opus 4.6 is Anthropic"));
    const messages = JSON.parse(readFileSync("public/i18n/en.json", "utf8"));
    const t = createTranslator({locale: "en", messages});
    mock.module("next-intl/server", () => ({getTranslations: async () => t, getLocale: async () => "en"}));
    const {env} = await import("@/lib/config/env");
    mock.module("@/lib/api/page-data", () => ({getDocsApiKey: async () => ({apiUrl: env.apiUrl, placeholder: "SYNTHETIC_KEY"}), emptyPageData: () => {throw new Error("Unexpected fallback")}, getModelsPageData: async () => ({catalogModels: [model], topModels: [{name: model.model_name, description: model.description, vendorName: model.vendor}], vendorNames: [], dehydrated: {queries: [], mutations: []}})}));
    const base = "./src/components/pages/navbar/models/detail/";
    mock.module(base + "header/model-live-stats", () => ({ModelLiveStats: async () => null}));
    const navigation = await import("@/i18n/navigation");
    mock.module("@/i18n/navigation", () => ({...navigation, Link: ({children, prefetch, ...props}) => React.createElement("a", props, children)}));
    const nuqs = await import("nuqs");
    let window = "24h";
    mock.module("nuqs", () => ({...nuqs, useQueryState: key => [key === "period" ? "week" : window, () => {}]}));
    let perf = {}, uptime = [], ranking = {}, benchmarks = {};
    mock.module("@/hooks/models/perf-metrics-hook", () => ({usePerfMetricsQuery: () => ({data: perf, isLoading: false})}));
    mock.module("@/hooks/models/model-status-hook", () => ({useModelStatusBucketsQuery: () => ({data: uptime, isLoading: false})}));
    mock.module("@/hooks/models/model-ranking-hook", () => ({useModelRankingQuery: () => ({data: ranking, isLoading: false})}));
    mock.module("@/hooks/models/benchmarks-hook", () => ({useBenchmarksQuery: () => ({data: benchmarks, isLoading: false})}));

    const render = node => parseHTML(renderToStaticMarkup(React.createElement(NextIntlClientProvider, {locale: "en", messages, timeZone: "UTC"}, node))).document;
    const {PerformanceSection} = await import(base + "tabs/performance-section");
    const {UptimeSection} = await import(base + "tabs/uptime-section");
    const {ModelRankingSection} = await import(base + "tabs/model-ranking-section");
    const {BenchmarksSection} = await import(base + "tabs/benchmarks-section");
    const {PerfUptimePanel} = await import(base + "tabs/perf-uptime-panel");
    const panelProps = {modelName: original.model_name, vendorName: "Anthropic"};
    for (const node of [React.createElement(PerformanceSection, panelProps), React.createElement(UptimeSection, {model: original.model_name}), React.createElement(ModelRankingSection, panelProps), React.createElement(BenchmarksSection, panelProps), React.createElement(PerfUptimePanel, panelProps)]) assert.equal(render(node).toString(), "");
    benchmarks = {designArena: [{category: "design", elo: 1200, winRate: 50, percentile: 80}]};
    let doc = render(React.createElement(PerfUptimePanel, panelProps));
    assert(doc.querySelector("#performance h2"));
    assert.equal(doc.querySelectorAll("#performance h2").length, 1);
    assert(doc.querySelector("#performance h3"));
    assert(doc.toString().includes("1200"));
    assert(![...doc.querySelectorAll("h3")].some(h => h.textContent === t("MODELS.DETAIL.UPTIME")));
    benchmarks = {};
    for (const key of ["24h", "7d"]) {
      window = key;
      uptime = [{day: "2026-01-02T03:15:00Z", bar: [{status: "success", height: 100}], card: [], events: []}];
      doc = render(React.createElement(PerfUptimePanel, panelProps));
      const label = doc.querySelector('[data-slot="status-bar-item"]').getAttribute("aria-label");
      assert.equal(label, new Intl.DateTimeFormat("en", {dateStyle: "medium", timeStyle: "short"}).format(new Date(uptime[0].day)));
      assert(!label.includes("Day 1"));
    }
    uptime = [];
    const {GroupPricingSection} = await import(base + "pricing/group-pricing-section");
    const model = {...original, vendor: "Anthropic", vendor_id: 1, type: "text", tags: ["Text"], metadata: {}, enable_groups: ["lane"], input_price: 3, output_price: 6, fixed_price: 0.26, model_ratio: 1.5, completion_ratio: 2, is_free: false, is_fixed_price: false, is_tiered: false};
    const groupProps = {model, groupRatioMap: {lane: 1}, groupProviders: {}};
    doc = render(React.createElement(GroupPricingSection, groupProps));
    assert.equal(doc.querySelector("table"), null);
    assert.equal(doc.querySelector("button[aria-expanded]").getAttribute("aria-expanded"), "false");
    doc = render(React.createElement(GroupPricingSection, {...groupProps, defaultOpen: true}));
    assert.equal(doc.querySelectorAll("th").length, 3);
    perf = {groups: [{group: "lane", avg_ttft_ms: 0, success_rate: 0, uptime_percent: null, cache_hit_percent: 0}]};
    doc = render(React.createElement(GroupPricingSection, {...groupProps, defaultOpen: true}));
    assert.equal(doc.querySelectorAll("th").length, 5);
    assert.equal([...doc.querySelectorAll("td")].filter(cell => cell.textContent === "0.00%").length, 2);
    const {ModelDescription} = await import(base + "header/model-description");
    assert.equal(render(React.createElement(ModelDescription, {text: "Deutsch"})).querySelector("[lang]"), null);
    assert.equal(render(React.createElement(ModelDescription, {text: "English", lang: "en"})).querySelector("p").getAttribute("lang"), "en");
    const {ModelDetail} = await import(base + "model-detail");
    const {TryInChatButton} = await import(base + "header/try-in-chat-button");
    const {StudioEntryLink} = await import("./src/components/pages/navbar/studio/studio-entry-link");
    const walk = node => Array.isArray(node) ? node.flatMap(walk) : React.isValidElement(node) ? [node, ...walk(node.props.children)] : [];
    for (const type of ["text", "image", "video"]) {
      for (const offline of [false, true]) {
        const nodes = walk(await ModelDetail({model: {...model, type, is_fixed_price: type !== "text"}, models: [model], groupRatioMap: {lane: 1}, offline, vendorHref: "/models"}));
        assert.equal(nodes.filter(n => n.props.id === "pricing").length, 1);
        assert.equal(nodes.filter(n => n.type === "h1")[0].props.children, model.model_name);
        assert.equal(nodes.filter(n => n.type === TryInChatButton).length, type === "text" ? 1 : 0);
        assert.equal(nodes.filter(n => n.type === StudioEntryLink).length, type !== "text" && !offline ? 1 : 0);
        assert.equal(nodes.find(n => n.type === ModelDescription).props.lang, undefined);
        assert(nodes.find(n => n.type === ModelDescription).props.text.startsWith("Claude Opus 4.6"));
        assert.equal(nodes.find(n => n.type === GroupPricingSection).props.defaultOpen, false);
        const introIndex = nodes.findIndex(n => n.type === ModelDescription);
        const actionIndex = nodes.findIndex(n => n.type === "a" && n.props.href === "#how-to-call");
        assert(introIndex < actionIndex);
      }
    }
    mock.module(base + "resolve-slug", () => ({resolveSlug: async () => ({kind: "model", model: {model, models: [model], atCapacity: false}}), canonicalHref: () => "/models", vendorHref: () => "/models"}));
    mock.module("@/server/models/pricing/pricing.service", () => ({getVendorCatalog: async () => [model]}));
    const {generateMetadata} = await import("./src/app/[locale]/(navbar)/models/[...slug]/page");
    const head = await generateMetadata({params: Promise.resolve({locale: "en", slug: ["anthropic", model.model_name]}), searchParams: Promise.resolve({})});
    const expected = (await getModelDescription(model, "en")).text;
    assert.equal(head.description, expected);
    assert.equal(head.openGraph.description, expected);
    const {ModelSchema} = await import(base + "model-schema");
    const schemaNodes = walk(await ModelSchema({model: {...model, fixed_price: 0}, models: [model], canonical: model, locale: "en", fallbackDescription: "Fallback", idSlug: "model"}));
    assert.equal(schemaNodes.find(n => n.props.id === "model-product").props.data.description, expected);
    const {VendorModelsPage} = await import("./src/components/pages/navbar/models/vendor/vendor-page");
    const {VendorModelCard} = await import("./src/components/pages/navbar/models/vendor/vendor-model-card");
    const vendorNodes = walk(await VendorModelsPage({vendor: "Anthropic", models: [model]}));
    assert.equal(vendorNodes.find(n => n.type === VendorModelCard).props.description.text, expected);
    const heldNodes = walk(await VendorModelsPage({vendor: "Anthropic", models: [{...model, description: " "}]}));
    assert.equal(heldNodes.find(n => n.type === VendorModelCard).props.description.text, "");
    const {default: ModelsPage} = await import("./src/app/[locale]/(navbar)/models/page");
    const listing = walk(await ModelsPage({params: Promise.resolve({locale: "en"})}));
    assert.equal(listing.find(n => n.props.id === "models-collection").props.data.mainEntity.itemListElement[0].description, expected);
    const {HowToCallSection} = await import(base + "seo/how-to-call-section");
    const how = walk(await HowToCallSection({model, apiUrl: env.apiUrl, placeholder: "SYNTHETIC_KEY", supportedParameters: React.createElement("p", null, "Specific parameter")}));
    assert.equal(how.filter(n => n.type === "table").length, 0);
    assert.equal(how.filter(n => n.type === "details").length, 1);
    assert.equal(how.find(n => n.type === "details").props.open, undefined);
    assert.equal(how.filter(n => n.type === "dt").length, 2);
    assert(how.some(n => n.props.href === "/docs"));
    const {modelSeoFaqItems} = await import(base + "seo/model-seo");
    for (const locale of ["ar", "de", "en", "es", "fr", "he", "hi", "id", "it", "ja", "ko", "pl", "pt-BR", "ru", "tr", "vi", "zh-CN", "zh-TW"]) {
      const localMessages = JSON.parse(readFileSync("public/i18n/" + locale + ".json", "utf8"));
      const translate = createTranslator({locale, messages: localMessages});
      for (const [type, key] of [["video", "PER_SECOND_UNIT"], ["image", "PER_IMAGE_UNIT"], ["text", "PER_REQUEST_UNIT"]]) {
        const faq = modelSeoFaqItems(translate, {model: {...model, type, is_fixed_price: true}, siblings: [], apiUrl: env.apiUrl, locale});
        assert(faq.some(item => item.a.includes(translate("MODEL_PAGE." + key))), locale + ": " + type);
      }
    }
    console.log("distillation checks passed");
    process.exit(0);
    `,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  expect(new TextDecoder().decode(result.stderr)).toBe("");
  expect(result.exitCode).toBe(0);
  expect(new TextDecoder().decode(result.stdout)).toContain(
    "distillation checks passed",
  );
}, 30000);
