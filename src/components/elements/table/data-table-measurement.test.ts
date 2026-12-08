import { expect, test } from "bun:test";

test("virtual sticky tables remeasure document coordinates and columns after mount, data and layout changes", () => {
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
    const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
    let top = 400, width = 180, margin = -1, observed = [];
    window.scrollY = 200;
    window.HTMLElement.prototype.getBoundingClientRect = function() { return {top, width, height: 50, left: 0, right: width, bottom: top + 50}; };
    Object.defineProperty(window.HTMLElement.prototype, "offsetWidth", { get() { return width; } });
    globalThis.ResizeObserver = class { constructor(callback) { this.callback = callback; observed.push(this); } observe() {} disconnect() {} };
    mock.module("next-intl", () => ({ useTranslations: () => key => key }));
    mock.module("@tanstack/react-virtual", () => ({useWindowVirtualizer: options => {margin = options.scrollMargin; return { options, getVirtualItems: () => options.count ? [{index: 0, start: options.scrollMargin, end: options.scrollMargin + 53}] : [], getTotalSize: () => options.count * 53}; }}));
    const { DataTable } = await import("./src/components/elements/table/data-table");
    const { DataTableId } = await import("./src/lib/types/enums");
    const root = createRoot(document.getElementById("root"));
    const columns = [{accessorKey: "name", header: "Name", cell: info => info.getValue()}];
    const render = async (data, windowVirtual = true, stickyHeaderTop = "90px") => act(async () => root.render(React.createElement(DataTable, {id: DataTableId.MODELS, data, columns, windowVirtual, stickyHeaderTop})));
    await render([{name: "one"}, {name: "two"}]);
    assert.equal(margin, 600);
    assert.equal(document.querySelector("th").style.width, "180px");
    top = 100; width = 240;
    await render([{name: "one"}]);
    assert.equal(margin, 300);
    assert.equal(document.querySelector("th").style.width, "240px");
    top = 150; width = 260;
    await act(async () => observed.at(-1).callback());
    assert.equal(margin, 350);
    assert.equal(document.querySelector("th").style.width, "260px");
    await render([]);
    assert.equal(document.querySelectorAll("tbody tr").length, 1);
    await render([{name: "plain"}], false, undefined);
    assert.ok(document.querySelector("tbody").textContent.includes("plain"));
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
