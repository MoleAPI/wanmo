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
    const panelProps = {modelName: original.model_name, displayName: "Claude Opus 4.6"};
    for (const node of [React.createElement(PerformanceSection, panelProps), React.createElement(UptimeSection, {model: original.model_name}), React.createElement(ModelRankingSection, panelProps), React.createElement(BenchmarksSection, panelProps), React.createElement(PerfUptimePanel, panelProps)]) assert.equal(render(node).toString(), "");
    benchmarks = {designArena: [{category: "design", elo: 1200, winRate: 50, percentile: 80}]};
    let doc = render(React.createElement(PerfUptimePanel, panelProps));
    assert.equal(doc.querySelector("#performance h2").textContent, t("MODEL_SEO.PERFORMANCE_H2", {name: "Claude Opus 4.6"}));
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
      assert.equal(doc.querySelectorAll("#performance h3").length, 1);
      const percentage = [...doc.querySelectorAll("#performance span")].find(el => el.textContent === "100.00%");
      assert(percentage);
      assert(!percentage.hasAttribute("aria-label"));
      assert.equal(percentage.parentElement.getAttribute("title"), t("MODELS.DETAIL.STAT_UPTIME_HINT"));
      assert.equal(doc.querySelectorAll('[role="group"]').length, 1);
      assert(!doc.toString().includes(t("MODELS.DETAIL.STAT_WINDOW_HINT")));
      assert.equal(doc.querySelectorAll("#performance p").length, 0);
    }
    uptime = [{day: "2026-01-02T03:15:00Z", bar: [{status: "error", height: 100}], card: [], events: []}];
    doc = render(React.createElement(UptimeSection, {model: original.model_name}));
    const zeroPercentage = doc.querySelector("span.tabular-nums");
    assert.equal(zeroPercentage.textContent, "0.00%");
    assert(!zeroPercentage.hasAttribute("aria-label"));
    uptime = [];
    const {GroupPricingSection} = await import(base + "pricing/group-pricing-section");
    const model = {...original, vendor: "Anthropic", vendor_id: 1, type: "text", tags: ["Text"], metadata: {}, enable_groups: ["lane"], input_price: 3, output_price: 6, fixed_price: 0.26, model_ratio: 1.5, completion_ratio: 2, is_free: false, is_fixed_price: false, is_tiered: false};
    const groupProps = {model, groupRatioMap: {lane: 1}, groupProviders: {}};
    doc = render(React.createElement(GroupPricingSection, groupProps));
    assert.equal(doc.querySelector("table"), null);
    assert.equal(doc.querySelectorAll("#pricing").length, 1);
    assert(doc.querySelector("#pricing h2").classList.contains("sr-only"));
    assert.equal(doc.querySelectorAll("button[aria-expanded]").length, 1);
    assert(doc.getElementById(doc.querySelector("button[aria-controls]").getAttribute("aria-controls")).hasAttribute("hidden"));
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
    const {ModelQuickGeneratePanel} = await import(base + "model-quick-generate-panel");
    assert.equal(render(React.createElement(StudioEntryLink, {data: {kind: "image", model: "synthetic-image"}, className: ""}, "Studio")).querySelector("a").getAttribute("title"), null);
    const walk = node => Array.isArray(node) ? node.flatMap(walk) : React.isValidElement(node) ? [node, ...walk(node.props.children)] : [];
    for (const type of ["text", "image", "video"]) {
      for (const offline of [false, true]) {
        const nodes = walk(await ModelDetail({model: {...model, type, is_fixed_price: type !== "text"}, models: [model], groupRatioMap: {lane: 1}, offline, vendorHref: "/models"}));
        assert.equal(nodes.filter(n => n.type === GroupPricingSection).length, 1);
        assert.equal(nodes.filter(n => n.type === "aside").length, 0);
        assert.equal(nodes.filter(n => n.type === "h1")[0].props.children, model.model_name);
        assert.equal(nodes.filter(n => n.type === TryInChatButton).length, type === "text" ? 1 : 0);
        assert.equal(nodes.filter(n => n.type === StudioEntryLink).length, type !== "text" && !offline ? 1 : 0);
        if (type !== "text" && !offline) {
          const quick = render(nodes.find(n => n.type === ModelQuickGeneratePanel));
          const cta = quick.querySelector("#quick-generate a");
          assert.equal(cta.getAttribute("title"), t("STUDIO.QUICK_PANEL.NOTE"));
          assert(cta.textContent.includes(t("STUDIO.COMMON.OPEN_IN_STUDIO")));
          assert(![...quick.querySelectorAll("p")].some(p => p.textContent === t("STUDIO.QUICK_PANEL.NOTE")));
        }
        assert.equal(nodes.find(n => n.type === ModelDescription).props.lang, undefined);
        assert(nodes.find(n => n.type === ModelDescription).props.text.startsWith("Claude Opus 4.6"));
        const pricing = nodes.find(n => n.type === GroupPricingSection);
        assert.equal(pricing.props.defaultOpen, false);
        const summary = render(pricing.props.summary);
        assert(summary.documentElement.textContent.includes(type === "text" ? "$3.00" : "$0.26"));
        assert(summary.documentElement.textContent.includes(t("MODEL_PAGE." + (type === "text" ? "PER_MILLION_UNIT" : type === "image" ? "PER_IMAGE_UNIT" : "PER_SECOND_UNIT"))));
        const amounts = [...summary.querySelectorAll('[dir="ltr"]')].filter(el => el.textContent.includes("$"));
        assert.equal(amounts.length, type === "text" ? 2 : 1);
        for (const amount of amounts) assert(amount.classList.contains("whitespace-nowrap"));
        const introIndex = nodes.findIndex(n => n.type === ModelDescription);
        const actionIndex = nodes.findIndex(n => n.type === "a" && n.props.href === "#how-to-call" && !n.props["aria-label"]);
        assert(introIndex < actionIndex);
      }
    }
    for (const [tags, metadata, expected] of [[[], {}, 1], [["Text"], {}, 0], [[], {inputModalities: ["text"], outputModalities: ["text"]}, 0]]) {
      const nodes = walk(await ModelDetail({model: {...model, tags, metadata}, models: [model], groupRatioMap: {lane: 1}, offline: false, vendorHref: "/models"}));
      assert.equal(nodes.filter(n => n.props.title === t("MODEL_SEO.SPEC_MODALITY")).length, expected);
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
    const {CompareSiblingsSection} = await import(base + "seo/compare-siblings-section");
    const peers = Array.from({length: 7}, (_, i) => ({...model, model_name: "synthetic-" + i, metadata: {contextWindow: i === 6 ? 1000000 : 128000}, release_ts: i + 1}));
    const current = {...model, metadata: {contextWindow: 1000000}};
    doc = render(await CompareSiblingsSection({model: current, siblings: peers.slice(0, 6), comparisonSet: [current, ...peers]}));
    assert.equal(doc.querySelectorAll("thead th").length, 5);
    assert.equal(doc.querySelectorAll("tbody tr").length, 5);
    for (const row of doc.querySelectorAll("tbody tr")) {
      assert.equal(row.querySelectorAll("td").length, 5);
      assert(row.querySelector("td div").children.length <= 2);
    }
    assert(!doc.documentElement.textContent.includes(t("MODEL_SEO.TAG_LARGEST_CONTEXT")));
    assert(!doc.documentElement.textContent.includes(t("MODEL_SEO.COMPARE_DESC")));
    assert(!doc.documentElement.textContent.includes(t("MODEL_SEO.COMPARE_UNIT_NOTE")));
    assert.equal(doc.querySelector("tbody tr td").textContent.includes(model.model_name), true);
    for (const [type, unit] of [["video", "PER_SECOND_UNIT"], ["image", "PER_IMAGE_UNIT"], ["text", "PER_REQUEST_UNIT"]]) {
      doc = render(await CompareSiblingsSection({model: {...model, type, is_fixed_price: true}, siblings: [peers[0]]}));
      const cell = doc.querySelectorAll("tbody tr:first-child td")[2];
      const compact = {video: "PER_SECOND", image: "PER_IMAGE", text: "PER_REQUEST"}[type];
      assert(cell.textContent.includes(t("MODELS.PRICE." + compact)));
      assert(cell.textContent.includes("$0.26"));
    }
    for (const extra of [{is_tiered: true}, {grid_pricing: [{price: 0.26, unit: "second"}]}]) {
      doc = render(await CompareSiblingsSection({model: {...model, ...extra}, siblings: [peers[0]]}));
      assert(!doc.querySelectorAll("tbody tr:first-child td")[2].textContent.includes("$"));
    }
    const {siblingTags} = await import(base + "seo/model-seo");
    const fixedVideo = {...model, is_fixed_price: true, type: "video"};
    assert(!siblingTags(fixedVideo, [fixedVideo, {...model, fixed_price: 1}], model.model_name).includes("CHEAPEST"));
    assert(!siblingTags({...model, is_tiered: true}, [model, peers[0]], model.model_name).includes("CHEAPEST"));
    assert(siblingTags(current, [current, peers[0]], current.model_name).includes("LARGEST_CONTEXT"));
    assert(!siblingTags(current, [current, peers[6]], current.model_name).includes("LARGEST_CONTEXT"));
    const publicPrice = {tier: "default", ratio: 0.378, unit: "usd_per_million_tokens", rates: {input: 3, output: 6}, comparison: {kind: "provider_official", rates: {input: 5, output: 10}, source_url: env.siteOrigin, source_checked_at: "2026-01-02"}};
    const {ModelListCard} = await import(base + "../browse/model-list-card");
    const {ModelNameCell} = await import(base + "../browse/model-columns");
    const discounted = {...model, public_price: publicPrice};
    doc = render(React.createElement(ModelListCard, {model: discounted}));
    assert.deepEqual([...doc.querySelectorAll("s")].map(n => n.textContent), ["$5.00/M", "$10.00/M"]);
    assert(!doc.querySelector("a[target=_blank]"));
    assert(doc.documentElement.textContent.includes("$3.00/M"));
    assert(!doc.documentElement.textContent.includes("0.378"));
    const {PriceCompareCell} = await import("@/components/elements/pricing/price-compare-cell");
    const tablePrice = render(React.createElement(PriceCompareCell, {value: 3, original: 5, unit: "perM", comparisonKind: "provider_official", sourceUrl: env.siteOrigin}));
    const comparisonLine = tablePrice.querySelector("s").parentElement;
    assert(comparisonLine.classList.contains("w-max"));
    assert.equal(comparisonLine.textContent, "$5.00/M40% off");
    const off = pct => t("MODELS.TABLE.OFF", {pct});
    assert.equal(doc.documentElement.textContent.split(off(40)).length, 2);
    const card = comparison => render(React.createElement(ModelListCard, {model: {...model, public_price: {...publicPrice, comparison}}}));
    doc = card({...publicPrice.comparison, rates: {input: 5, output: 8}});
    assert.deepEqual([...doc.querySelectorAll("s")].map(n => n.parentElement.textContent), ["$5.00/M" + off(40), "$8.00/M" + off(25)]);
    doc = card({...publicPrice.comparison, source_url: ""});
    assert(!doc.querySelector("s"));
    assert(!doc.documentElement.textContent.includes(off(40)));
    doc = render(React.createElement(ModelNameCell, {model: discounted, compact: true, flatNoParamsLabel: ""}));
    assert(doc.querySelector('[title="Anthropic"]'));
    assert(!doc.documentElement.textContent.includes("0.378"));
    const priceSummary = async comparison => {
      const priced = {...model, public_price: {...publicPrice, comparison}};
      const nodes = walk(await ModelDetail({model: priced, models: [priced], groupRatioMap: {lane: 0.378}, offline: false, vendorHref: "/models"}));
      return render(nodes.find(n => n.type === GroupPricingSection));
    };
    doc = await priceSummary(publicPrice.comparison);
    assert.deepEqual([...doc.querySelectorAll("s")].map(n => n.textContent), ["$5.00", "$10.00"]);
    assert.equal(doc.querySelector("a"), null);
    assert(!doc.documentElement.textContent.includes("0.378"));
    for (const comparison of [{...publicPrice.comparison, kind: "estimate"}, {...publicPrice.comparison, source_url: ""}, {...publicPrice.comparison, source_checked_at: ""}]) {
      assert.equal((await priceSummary(comparison)).querySelector("s"), null);
    }
    const {HowToCallSection} = await import(base + "seo/how-to-call-section");
    const how = walk(await HowToCallSection({model, apiUrl: env.apiUrl, placeholder: "SYNTHETIC_KEY", supportedParameters: React.createElement("p", null, "Specific parameter")}));
    assert.equal(how.filter(n => n.type === "table").length, 0);
    assert.equal(how.filter(n => n.type === "details").length, 1);
    assert.equal(how.find(n => n.type === "details").props.open, undefined);
    assert.equal(how.filter(n => n.type === "dt").length, 2);
    assert(how.some(n => n.props.href === "/docs"));
    assert(!how.some(n => n.props.description === t("MODEL_PAGE.CODE_DESC", {appName: "Wanmo"})));
    assert.equal(how.filter(n => n.props.href === "/docs").length, 1);
    const {modelSeoFaqItems} = await import(base + "seo/model-seo");
    const {ModelFaq} = await import(base + "header/model-faq");
    const faq = modelSeoFaqItems(t, {model: {...model, fixed_price: 0}, siblings: [], apiUrl: env.apiUrl, locale: "en"});
    doc = render(React.createElement(ModelFaq, {title: "FAQ", items: faq}));
    assert.equal(doc.querySelectorAll("details[open]").length, 0);
    assert.deepEqual([...doc.querySelectorAll("details p")].map(p => p.textContent), faq.map(item => item.a));
    assert.deepEqual(schemaNodes.find(n => n.props.id === "model-faq").props.data.mainEntity.map(item => item.acceptedAnswer.text), faq.map(item => item.a));
    for (const locale of ["ar", "de", "en", "es", "fr", "he", "hi", "id", "it", "ja", "ko", "pl", "pt-BR", "ru", "tr", "vi", "zh-CN", "zh-TW"]) {
      const localMessages = JSON.parse(readFileSync("public/i18n/" + locale + ".json", "utf8"));
      const translate = createTranslator({locale, messages: localMessages});
      for (const [type, key] of [["video", "PER_SECOND_UNIT"], ["image", "PER_IMAGE_UNIT"], ["text", "PER_REQUEST_UNIT"]]) {
        const faq = modelSeoFaqItems(translate, {model: {...model, type, is_fixed_price: true}, siblings: [], apiUrl: env.apiUrl, locale});
        assert(faq.some(item => item.a.includes(translate("MODEL_PAGE." + key))), locale + ": " + type);
      }
    }
    const {window: domWindow} = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, {window: domWindow, document: domWindow.document, HTMLElement: domWindow.HTMLElement, Element: domWindow.Element, Node: domWindow.Node, IS_REACT_ACT_ENVIRONMENT: true});
    const {createRoot} = await import("react-dom/client");
    const root = createRoot(document.getElementById("root"));
    await React.act(async () => {root.render(React.createElement(NextIntlClientProvider, {locale: "en", messages, timeZone: "UTC"}, React.createElement(GroupPricingSection, {...groupProps, summary: React.createElement("span", null, "Synthetic price")})));});
    let button = document.querySelector("#pricing button[aria-expanded]");
    const panelId = button.getAttribute("aria-controls");
    assert.equal(button.getAttribute("aria-expanded"), "false");
    assert(document.getElementById(panelId).hasAttribute("hidden"));
    await React.act(async () => {button.click();});
    button = document.querySelector("#pricing button[aria-expanded]");
    assert.equal(button.getAttribute("aria-expanded"), "true");
    assert.equal(button.getAttribute("aria-controls"), panelId);
    assert(!document.getElementById(panelId).hasAttribute("hidden"));
    assert(document.querySelector("#pricing table"));
    assert.equal(document.querySelectorAll("button[aria-expanded]").length, 1);
    await React.act(async () => {button.click();});
    assert.equal(document.querySelector("#pricing table"), null);
    await React.act(async () => {root.unmount();});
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
