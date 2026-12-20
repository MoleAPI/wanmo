import { expect, test } from "bun:test";

test("desktop workspace transitions respect manual toggles and mobile state", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    import { atom, createStore, Provider } from "jotai";
    const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
    let path = "/create", desktop = true;
    window.matchMedia = () => ({ matches: desktop });
    const open = atom(true), store = createStore();
    const Box = ({children}) => React.createElement("div", null, children);
    const Empty = () => null;
    mock.module("next-intl", () => ({ useTranslations: () => key => key }));
    mock.module("@/components/pages/sidebar/billing/account-stats",()=>({EmptyBalanceBanner:Empty}));
    mock.module("@/store/client-store", () => ({ sidebarOpenAtom: open }));
    mock.module("@/i18n/navigation", () => ({ usePathname: () => path }));
    mock.module("@/components/elements/feedback/content-boundary", () => ({ContentBoundary: Box}));
    mock.module("@/components/layout/sidebar/app-sidebar", () => ({AppSidebar: Empty}));
    mock.module("@/components/layout/sidebar/sidebar-header", () => ({SidebarHeader: Empty}));
    mock.module("@/components/pages/auth/terms-acceptance-gate", () => ({TermsAcceptanceGate: Empty}));
    mock.module("@/components/ui/sidebar", () => ({SidebarInset: Box, SidebarProvider: Box}));
    const { SidebarLayout } = await import("./src/components/layout/sidebar/sidebar-layout");
    const root = createRoot(document.getElementById("root"));
    let navConfig = "chat";
    const render = () => act(async () => root.render(React.createElement(Provider, {store}, React.createElement(SidebarLayout, {navConfig}))));
    await render(); assert.equal(store.get(open), false);
    assert.equal(document.querySelector('a[href="#main-content"]').textContent, "COMMON.SKIP_TO_CONTENT");
    assert.equal(document.getElementById("main-content").getAttribute("tabindex"), "-1");
    await act(async () => store.set(open, true)); await render(); assert.equal(store.get(open), true);
    path = "/create/image"; await render(); assert.equal(store.get(open), true);
    path = "/chat"; await render(); assert.equal(store.get(open), true);
    await act(async () => store.set(open, false)); await render(); assert.equal(store.get(open), false);
    path = "/chat/example"; await render(); assert.equal(store.get(open), false);
    path = "/create"; await render(); assert.equal(store.get(open), false);
    desktop = false; path = "/chat"; await render(); assert.equal(store.get(open), false);
    desktop = true; navConfig = "docs"; await render(); assert.equal(store.get(open), false);
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
