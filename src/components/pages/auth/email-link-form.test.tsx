import { expect, test } from "bun:test";

test("login shares verification across providers and chat preserves the original code on resend", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    const { window } = parseHTML("<html><body><main></main></body></html>");
    const { document } = window;
    Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
    const sent = [], starts = [], redirects = [];
    window.location = {origin:"https://example.com",assign: u=>redirects.push(new URL(u).hostname)};
    const oauth = {state:{get: async ({query})=>{
      starts.push([query.provider,query.turnstile]);
      return {status:200,data:"fixture"};
    }}};
    const api = { post: async data => { sent.push(data); return { data: { success: true } }; } };
    mock.module("@/lib/rpc", () => ({ rpc: { api: { auth: { account: { oauth, login: { "email-link": api } } } } } }));
    mock.module("next-intl", () => ({ useTranslations: () => k => k, useLocale: () => "en" }));
    mock.module("@/hooks/ops/status-hook", () => ({ useStatusQuery: () => ({ data: {
      email_link_login: true, google_oauth: true, github_oauth: true, turnstile_check: true, turnstile_site_key: "fixture",
    } }) }));
    mock.module("@/hooks/ui/use-rp-form", () => ({ useMarkDirtyForm() {} }));
    mock.module("@/lib/analytics", () => ({ trackEvent() {}, errorCategory: () => "other" }));
    mock.module("@/i18n/navigation", () => ({ Link: "a", getPathname() {} }));
    mock.module("@/components/ui/glass-auth-card", () => ({ GlassAuthCard: ({ children }) => children }));
    mock.module("@/components/ui/input", () => ({ Input: "input" }));
    mock.module("@/components/ui/button", () => ({ Button: "button" }));
    mock.module("@/components/pages/auth/terms-notice", () => ({ useTermsShown: () => ({}), TermsNotice: () => null }));
    mock.module("@/components/pages/auth/twofa-form", () => ({ TwoFAForm: () => null }));
    mock.module("@/components/pages/auth/auth-redirect-capture", () => ({ finishLogin() {} }));
    let verify;
    mock.module("@/components/pages/auth/auth-turnstile", () => ({ AuthTurnstile: ({ onToken }) => {
      verify = onToken;
      return React.createElement("aside");
    }}));
    const { EmailLinkForm } = await import("./src/components/pages/auth/email-link-form");
    const root = createRoot(document.querySelector("main"));
    await act(async () => root.render(React.createElement(EmailLinkForm, { onPassword() {} })));
    const social = () => [...document.querySelectorAll("button[aria-label]")].filter(b=> b.getAttribute("aria-label").startsWith("AUTH.OAUTH."));
    assert.deepEqual(social().map(b=>b.getAttribute("aria-label")), ["AUTH.OAUTH.GOOGLE", "AUTH.OAUTH.GITHUB"]);
    assert.equal(document.querySelector("aside"),null);
    assert.ok(social().every(b=>!b.disabled && !b.closest("form")));
    await act(async()=>social()[0].click());
    assert.equal(document.querySelectorAll("aside").length,1);
    const cancelled = verify;
    await act(async()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="COMMON.CANCEL").click());
    await act(async()=>cancelled("stale"));
    assert.equal(starts.length,0);
    for (const i of [0,1]) {
      await act(async()=>social()[i].click());
      assert.ok(social().every(b=>b.disabled));
      await act(async()=>verify());
      assert.equal(starts.length,i);
      await act(async()=>{ verify("fresh"+i); verify("duplicate"); });
    }
    assert.deepEqual(starts,[["google","fresh0"],["github","fresh1"]]);
    assert.deepEqual(redirects,["accounts.google.com","github.com"]);
    await act(async () => root.render(null));
    const email = "user@example.com";
    await act(async () => root.render(React.createElement(EmailLinkForm, {
      initialEmail: email, earlyEmail: { sentAt: Date.now()-120000 }, onChatVerified: async () => true
    })));
    assert.equal(social().length,0);
    const resend = () => act(async () => [...document.querySelectorAll("button")].find(b => b.textContent === "AUTH.VERIFICATION.RESEND").click());
    const widget = () => document.querySelector("aside");
    assert.equal(widget(), null);
    await resend();
    assert.ok(widget());
    const input = document.querySelector("input");
    await act(async () => { input.value = "123456"; input.dispatchEvent(new window.Event("input", { bubbles:true })); });
    assert.equal(widget(), null);
    assert.equal(sent.length, 0);
    await resend();
    await act(async () => verify());
    assert.equal(input.value, "123456");
    assert.equal(sent.length, 0);
    await resend();
    await act(async () => verify("fresh"));
    assert.deepEqual(sent, [{ email, locale: "en", turnstile: "fresh" }]);
    assert.equal(input.value, "");
    assert.equal(widget(), null);
    await act(async () => root.unmount());
  `,
  ]);
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
}, 15000);
