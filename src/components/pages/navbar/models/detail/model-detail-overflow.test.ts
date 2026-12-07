import { expect, test } from "bun:test";

// Isolate server/query mocks from the rest of the suite. This checks rendered
// markup and containment rules, not browser geometry.
test("long model text wraps locally without shrinking group prices", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
      import { mock } from "bun:test";
      import { strict as assert } from "node:assert";
      import React from "react";
      import { renderToStaticMarkup } from "react-dom/server";
      import { createTranslator, NextIntlClientProvider } from "next-intl";
      import { readFileSync } from "node:fs";
      import { parseHTML } from "linkedom";
      const messages = JSON.parse(readFileSync("public/i18n/zh-CN.json", "utf8"));
      const t = createTranslator({locale: "zh-CN", messages});
      mock.module("next-intl/server", () => ({getTranslations: async () => t, getLocale: async () => "zh-CN"}));
      mock.module("@/lib/api/page-data", () => ({getDocsApiKey: async () => ({apiUrl: "https://gateway.example", placeholder: "SYNTHETIC_KEY"})}));
      mock.module("@/hooks/models/perf-metrics-hook", () => ({usePerfMetricsQuery: () => ({data: {groups: [{group: groupName, avg_ttft_ms: 1234, success_rate: 99.5, uptime_percent: 99.9, cache_hit_percent: 75.5}]}})}));
      const navigation = await import("@/i18n/navigation");
      mock.module("@/i18n/navigation", () => ({...navigation, Link: ({children, prefetch, ...props}) => React.createElement("a", props, children)}));
      const base = "./src/components/pages/navbar/models/detail/";
      mock.module("server-only", () => ({}));
      mock.module("@/data/model-descriptions", () => ({getModelDescription: async () => ({text: ""})}));
      mock.module(base + "header/model-live-stats", () => ({ModelLiveStats: async () => null}));
      const {ModelDetail} = await import(base + "model-detail");
      const {ModelFaq} = await import(base + "header/model-faq");
      const {ModelDescription} = await import(base + "header/model-description");
      const {ModelBreadcrumb} = await import(base + "header/model-breadcrumb");
      const {GroupPricingSection} = await import(base + "pricing/group-pricing-section");
      const {SeoHeading} = await import(base + "seo/seo-heading");
      const {UseCasesSection} = await import(base + "seo/use-cases-section");
      const {WhyWanmoSection} = await import(base + "seo/why-wanmo-section");
      const {CompareSiblingsSection} = await import(base + "seo/compare-siblings-section");

      const groupName = "synthetic-" + "LongGroupName".repeat(40);
      const name = "synthetic-" + "超长模型APIIdentifier".repeat(40);
      const model = {model_name: name, vendor: "synthetic", vendor_id: 1, tags: ["Text"], metadata: {}, enable_groups: [groupName], input_price: 3, output_price: 6, model_ratio: 1.5, completion_ratio: 2, is_free: false, is_fixed_price: false, is_tiered: false};
      const page = await ModelDetail({model, models: [model], groupRatioMap: {[groupName]: 1}, offline: false, vendorHref: "/models"});
      const nodes = [];
      function walk(node) {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!React.isValidElement(node)) return;
        nodes.push(node); walk(node.props.children);
      }
      walk(page);
      const has = (node, cls) => node.props.className?.split(/\\s+/).includes(cls);
      assert(!has(page, "wrap-anywhere"));
      assert(!has(page, "break-all"));
      const h1 = nodes.find(node => node.type === "h1");
      assert(has(h1, "wrap-anywhere"));
      const id = nodes.find(node => node.type === "code" && node.props.children === name);
      assert(id && has(id, "min-w-0") && has(id, "wrap-anywhere"));
      const idRow = nodes.find(node => node.type === "div" && node.props.children?.some?.(child => child?.type === "dd" && child.props.children?.some?.(n => n?.props?.children === id)));
      assert(has(idRow, "max-w-full") && has(idRow, "min-w-0"));
      const dd = idRow.props.children.find(child => child.type === "dd");
      assert(has(dd, "min-w-0"));
      assert.equal(dd.props.children[1].props.text, name, "copy keeps exact ID");
      const render = node => parseHTML(renderToStaticMarkup(React.createElement(NextIntlClientProvider, {locale: "zh-CN", messages, timeZone: "UTC"}, node))).document;
      const doc = render(React.createElement(React.Fragment, null,
        React.createElement(SeoHeading, {description: name}, name),
        React.createElement(ModelDescription, {text: name}),
        React.createElement(ModelFaq, {title: name, items: [{q: name + "?", a: name}]}),
        await ModelBreadcrumb({modelName: name, vendorName: "synthetic", vendorHref: "/models"}),
        await UseCasesSection({model}), await WhyWanmoSection({model}),
        await CompareSiblingsSection({model, siblings: [{...model, model_name: name + "-other"}]}),
        React.createElement(GroupPricingSection, {model, groupRatioMap: {[groupName]: 1}, groupProviders: {}, defaultOpen: true})
      ));
      const textNodes = [...doc.querySelectorAll("h2, #faq h3, p")].filter(el => el.textContent.includes(name));
      assert(textNodes.length >= 9, "exercise model interpolation across sections");
      for (const el of textNodes) assert(el.classList.contains("wrap-anywhere"), el.outerHTML.slice(0, 180));
      assert(doc.querySelector('[aria-current="page"]').classList.contains("truncate"));
      const group = [...doc.querySelectorAll("table")].find(table => table.textContent.includes("synthetic") && !table.textContent.includes(name));
      assert(group);
      assert(group.classList.contains("w-full") && group.classList.contains("min-w-max"));
      const headers = [...group.querySelectorAll("th")];
      assert.equal(headers.length, 7);
      assert(!headers[0].classList.contains("w-full"), "group header must not claim the table width");
      assert(headers[0].classList.contains("whitespace-nowrap"));
      for (const th of headers.slice(1)) {
        assert(th.classList.contains("whitespace-nowrap"));
        assert(th.classList.contains("text-right"));
      }
      const numericCells = [...group.querySelectorAll("tbody tr:first-child td")].slice(1);
      assert.equal(numericCells.length, 6);
      assert.deepEqual(numericCells.map(td => td.textContent), ["$3.00", "$6.00", "1.23s", "99.50%", "99.90%", "75.50%"]);
      for (const td of numericCells) {
        assert(td.classList.contains("whitespace-nowrap"));
        assert(td.classList.contains("text-right"));
      }
      const groupLabel = [...group.querySelectorAll("span")].find(el => el.textContent === groupName && el.classList.contains("truncate"));
      assert(groupLabel && groupLabel.classList.contains("max-w-48"));
      assert(group.querySelector("thead").textContent.includes(t("MODELS.DETAIL.GROUP_HEADER_INPUT")));
      const priceCells = [...group.querySelectorAll("td")].filter(td => td.textContent.startsWith("$"));
      assert.deepEqual(priceCells.map(td => td.textContent), ["$3.00", "$6.00"]);
      for (const td of priceCells) assert(td.classList.contains("whitespace-nowrap"));
      for (const cls of ["overflow-x-auto", "min-w-0", "max-w-full"]) assert(group.parentElement.classList.contains(cls));
      const fixed = render(React.createElement(GroupPricingSection, {model: {...model, type: "image", is_fixed_price: true, fixed_price: 0.15}, groupRatioMap: {[groupName]: 1}, groupProviders: {}, defaultOpen: true}));
      assert.equal(fixed.querySelectorAll("th").length, 6);
      for (const el of [...fixed.querySelectorAll("th")].slice(1).concat([...fixed.querySelectorAll("td")].slice(1))) {
        assert(el.classList.contains("whitespace-nowrap"));
        assert(el.classList.contains("text-right"));
      }
      assert(fixed.querySelectorAll("td")[1].textContent.startsWith("$0.15"));
      const groupSource = readFileSync(base + "pricing/group-pricing-section.tsx", "utf8");
      assert(groupSource.includes('text={props.group}'), "group copy keeps the untruncated value");
      const source = readFileSync(base + "model-quick-generate-panel.tsx", "utf8");
      const pre = source.match(/<pre[^>]+>/)[0];
      for (const cls of ["min-w-0", "max-w-full", "overflow-x-auto"]) assert(pre.includes(cls));
      const reference = readFileSync(base + "seo/how-to-call-section.tsx", "utf8");
      assert(reference.includes('min-w-0 font-mono text-sm wrap-anywhere'));
      assert(reference.includes('text={row.value}'));
      process.exit(0);
    `,
    ],
    { cwd: process.cwd(), env: process.env, timeout: 30000 },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
