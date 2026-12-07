import { expect, test } from "bun:test";

test("range switches survive empty and pending results and discover alternate data", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import { readFileSync } from "node:fs";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
    import { NextIntlClientProvider, createTranslator } from "next-intl";
    const {window} = parseHTML("<html><body><div id='root'></div></body></html>");
    window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
    Object.assign(globalThis, {window, document: window.document, HTMLElement: window.HTMLElement, location: {href: "about:blank", pathname: "/models/model", search: ""}, IS_REACT_ACT_ENVIRONMENT: true});
    const {NuqsTestingAdapter} = await import("nuqs/adapters/testing");
    const messages = JSON.parse(readFileSync("public/i18n/en.json", "utf8"));
    const t = createTranslator({locale: "en", messages});
    let values = {}, requests = new Map();
    const query = (kind, range) => useQuery({queryKey: [kind, range], queryFn: async () => {
      const key = kind + ":" + range;
      requests.set(key, (requests.get(key) ?? 0) + 1);
      return values[key] ?? (kind === "uptime" ? [] : {});
    }, staleTime: Infinity, retry: false});
    mock.module("@/hooks/models/model-status-hook", () => ({useModelStatusBucketsQuery: (model, bucket, hours) => {
      assert.equal(bucket, hours === 24 ? "15m" : "1h");
      return query("uptime", hours);
    }}));
    mock.module("@/hooks/models/perf-metrics-hook", () => ({usePerfMetricsQuery: (model, hours) => query("perf", hours)}));
    mock.module("@/hooks/models/model-ranking-hook", () => ({useModelRankingQuery: (model, period) => query("ranking", period)}));
    mock.module("@/hooks/models/benchmarks-hook", () => ({useBenchmarksQuery: () => query("benchmarks", "all")}));
    // Chart sizing is outside this DOM interaction test; keep its data visible.
    mock.module("recharts", () => Object.fromEntries(["Bar", "BarChart", "CartesianGrid", "ResponsiveContainer", "Tooltip", "XAxis", "YAxis", "Line", "LineChart"].map(name => [name, name === "ResponsiveContainer" ? ({children}) => children : name.endsWith("Chart") ? ({data}) => React.createElement("svg", {"data-series": JSON.stringify(data)}) : () => null])));
    const {PerfUptimePanel} = await import("./src/components/pages/navbar/models/detail/tabs/perf-uptime-panel");
    const root = createRoot(document.getElementById("root"));
    let serial = 0, client;
    const mount = async (data = {}, searchParams = "", liveStats) => {
      values = data; requests = new Map(); client?.clear();
      client = new QueryClient({defaultOptions: {queries: {retry: false}}});
      await act(async () => {
        root.render(React.createElement(QueryClientProvider, {client, key: ++serial},
          React.createElement(NuqsTestingAdapter, {hasMemory: true, searchParams},
            React.createElement(NextIntlClientProvider, {locale: "en", messages, timeZone: "UTC"},
              React.createElement(PerfUptimePanel, {modelName: "model", liveStats})))));
        await new Promise(resolve => setTimeout(resolve, 10));
      });
      await act(async () => {await new Promise(resolve => setTimeout(resolve, 10));});
    };
    const group = label => [...document.querySelectorAll('[role="group"]')].find(el => el.getAttribute("aria-label") === t(label));
    const windowGroup = () => group("MODELS.DETAIL.STAT_WINDOW");
    const rankingGroup = () => group("MODEL_PAGE.USAGE_TITLE");
    const click = async (container, label) => {
      assert(container, "selector must remain mounted");
      const button = [...container.querySelectorAll("button")].find(el => el.textContent === t(label));
      assert(button, "range must remain reachable");
      await act(async () => {button.click(); await new Promise(resolve => setTimeout(resolve, 10));});
      await act(async () => {await new Promise(resolve => setTimeout(resolve, 10));});
    };
    const noSelectedPanel = () => {
      assert(document.querySelector("#performance"));
      assert.equal(document.querySelectorAll("#performance h3").length, 0);
      assert.equal(document.querySelector('[data-slot="status-bar-item"]'), null);
      assert.equal(document.querySelector("svg[data-series]"), null);
      assert(!document.body.textContent.includes(t("MODEL_PAGE.USAGE_UNRANKED")));
    };
    const uptime = [{day: "2026-01-02T03:15:00Z", bar: [{status: "success", height: 100}], card: [], events: []}];
    const perf = {groups: [{group: "lane"}], summary: {avg_tps: 12, avg_latency_ms: 100, success_rate: 99}};
    for (const [kind, data] of [["uptime", uptime], ["perf", perf]]) {
      let settle;
      const pending = new Promise(resolve => {settle = resolve;});
      await mount({[kind + ":24"]: data, [kind + ":168"]: pending});
      assert(document.querySelector("#performance h3"));
      if (kind === "uptime") assert.equal(document.querySelector('[data-slot="status-bar-item"]').getAttribute("aria-label"), new Intl.DateTimeFormat("en", {dateStyle: "medium", timeStyle: "short"}).format(new Date(uptime[0].day)));
      await click(windowGroup(), "MODELS.DETAIL.WINDOW_7D");
      noSelectedPanel();
      assert.equal(windowGroup().querySelector('[aria-pressed="true"]').textContent, t("MODELS.DETAIL.WINDOW_7D"));
      await act(async () => {settle(kind === "uptime" ? [] : {}); await new Promise(resolve => setTimeout(resolve, 10));});
      noSelectedPanel();
      await click(windowGroup(), "MODELS.DETAIL.WINDOW_24H");
      assert(document.querySelector("#performance h3"));
      assert([...requests.values()].every(count => count === 1), "cache reuse must not poll or refetch on remount");
      await mount({[kind + ":168"]: data});
      noSelectedPanel();
      assert(windowGroup());
      await click(windowGroup(), "MODELS.DETAIL.WINDOW_7D");
      assert(document.querySelector("#performance h3"));
      if (kind === "uptime") assert.equal(document.querySelector('[data-slot="status-bar-item"]').getAttribute("aria-label"), new Intl.DateTimeFormat("en", {dateStyle: "medium", timeStyle: "short"}).format(new Date(uptime[0].day)));
    }
    const ranking = {rank: 2, total_tokens: 1234, growth_pct: 0, series: [{label: "Measured", tokens: 1234}]};
    let settleRanking;
    const pendingRanking = new Promise(resolve => {settleRanking = resolve;});
    await mount({"ranking:week": ranking, "ranking:month": pendingRanking});
    assert(document.querySelector("#performance h3"));
    await click(rankingGroup(), "RANKINGS.PERIODS.MONTH");
    noSelectedPanel();
    await act(async () => {settleRanking({}); await new Promise(resolve => setTimeout(resolve, 10));});
    noSelectedPanel();
    assert.equal(rankingGroup().querySelector('[aria-pressed="true"]').textContent, t("RANKINGS.PERIODS.MONTH"));
    await click(rankingGroup(), "RANKINGS.PERIODS.WEEK");
    assert(document.querySelector("svg[data-series]").getAttribute("data-series").includes("1234"));
    assert([...requests.values()].every(count => count === 1));
    for (const [period, label] of [["today", "TODAY"], ["month", "MONTH"], ["year", "YEAR"]]) {
      await mount({["ranking:" + period]: ranking});
      noSelectedPanel();
      assert(rankingGroup());
      await click(rankingGroup(), "RANKINGS.PERIODS." + label);
      assert(document.querySelector("#performance h3"));
      assert(document.querySelector("svg[data-series]"));
    }
    await mount();
    assert.equal(document.querySelector("#performance"), null);
    assert.equal(document.querySelector('[role="group"]'), null);
    await mount({}, "", React.createElement("p", null, "Measured weekly metrics"));
    assert(document.body.textContent.includes("Measured weekly metrics"));
    assert.equal(document.querySelector("#performance"), null);
    assert.equal(document.querySelector("h2"), null);
    await mount({"benchmarks:all": {designArena: [{category: "design", elo: 1200, winRate: 50, percentile: 80}]}});
    assert(document.querySelector("#performance h3"));
    assert(document.body.textContent.includes("1200"));
    assert.equal(windowGroup(), undefined);
    assert.equal(rankingGroup(), undefined);
    await act(async () => root.unmount()); client.clear();
    console.log("range recovery checks passed");
    process.exit(0);
    `,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  expect(new TextDecoder().decode(result.stderr)).toBe("");
  expect(result.exitCode).toBe(0);
  expect(new TextDecoder().decode(result.stdout)).toContain(
    "range recovery checks passed",
  );
}, 30000);
