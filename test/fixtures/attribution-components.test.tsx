import { mock } from "bun:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { act, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";

if (process.env.ATTRIBUTION_COMPONENT_FIXTURE === "1") {
  const { window } = parseHTML(
    "<html><body><div id='root'></div></body></html>",
  );
  const document = window.document;

  // A browser-like location, history and cookie jar the components can see.
  const loc = {
    pathname: "/",
    search: "",
    hostname: "wanmo.ai",
    protocol: "https:",
    origin: "https://wanmo.ai",
    href: "https://wanmo.ai/",
    assign: (url: string) => {
      assigned.push(url);
    },
  };
  const assigned: string[] = [];
  const historyCalls: string[] = [];
  let jar: Record<string, string> = {};
  let referrer = "";
  const cookieWrites: string[] = [];
  function navigate(url: string) {
    const u = new URL(url);
    loc.pathname = u.pathname;
    loc.search = u.search;
    loc.href = u.href;
  }
  Object.defineProperty(window, "location", { value: loc, configurable: true });
  Object.defineProperty(window, "history", {
    value: {
      replaceState: () => historyCalls.push("replaceState"),
      pushState: () => historyCalls.push("pushState"),
    },
    configurable: true,
  });
  Object.defineProperty(document, "referrer", {
    get: () => referrer,
    configurable: true,
  });
  Object.defineProperty(document, "cookie", {
    get: () =>
      Object.entries(jar)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    set: (value: string) => {
      cookieWrites.push(value);
      const pair = value.split(";")[0];
      const eq = pair.indexOf("=");
      jar[pair.slice(0, eq)] = pair.slice(eq + 1);
    },
    configurable: true,
  });

  type Call = [string, Record<string, unknown> | undefined];
  const tracked: Call[] = [];
  Object.assign(window, {
    umami: {
      track: (name: string, data?: Record<string, unknown>) =>
        tracked.push([name, data]),
    },
  });
  Object.assign(globalThis, {
    window,
    document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  // ---- module mocks (before any component import) ----
  let pathname = "/";
  let affParam: string | null = null;
  const affSetter: (string | null)[] = [];
  const affCookies: [string, string][] = [];
  mock.module("next/navigation", () => ({ usePathname: () => pathname }));
  mock.module("nuqs", () => ({
    parseAsString: {},
    useQueryState: () => [
      affParam,
      async (value: string | null) => {
        affSetter.push(value);
        affParam = value;
      },
    ],
    useQueryStates: (parsers: Record<string, unknown>) => {
      const params = new URLSearchParams(loc.search);
      return [
        Object.fromEntries(
          Object.keys(parsers).map((key) => [key, params.get(key)]),
        ),
      ];
    },
  }));
  mock.module("cookies-next/client", () => ({
    getCookie: (name: string) => jar[name],
    setCookie: (name: string, value: string) => affCookies.push([name, value]),
    deleteCookie: (name: string) => {
      delete jar[name];
    },
  }));
  mock.module("cookies-next", () => ({ setCookie: () => {} }));

  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  mock.module("@/components/elements/form/my-form-input", () => ({
    MyFormInput: () => null,
  }));
  mock.module("@/components/pages/auth/terms-notice", () => ({
    TermsNotice: () => null,
    useTermsShown: () => ({}),
  }));
  mock.module("@/components/ui/button", () => ({
    Button: ({
      children,
      variant: _v,
      size: _s,
      nativeButton: _n,
      render: _r,
      ...props
    }: Record<string, unknown>) => (
      <button {...props}>{children as ReactNode}</button>
    ),
  }));
  mock.module("@/components/ui/form", () => ({ Form: Box }));
  mock.module("@/components/ui/glass-auth-card", () => ({
    GlassAuthCard: Box,
  }));
  mock.module("@/components/ui/icon", () => ({ Icon: () => null }));
  let status: Record<string, unknown> = {};
  mock.module("@/hooks/ops/status-hook", () => ({
    useStatusQuery: () => ({ data: status }),
  }));
  mock.module("next-intl", () => ({
    useTranslations: () => (key: string) => key,
    useLocale: () => "en",
  }));
  const redirects: string[] = [];
  mock.module("@/i18n/navigation", () => ({
    Link: ({
      children,
      href,
      onClick,
      className,
    }: {
      children?: ReactNode;
      href: string;
      onClick?: (e: unknown) => void;
      className?: string;
    }) => (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    ),
    usePathname: () => pathname,
    useRouter: () => ({ push: (path: string) => redirects.push(path) }),
  }));
  mock.module("@/lib/utils/client", () => ({
    extractErrorDetail: String,
    handleError: () => {},
    copyText: async () => true,
    currentPathForRedirect: () => "/",
  }));
  mock.module("@/lib/utils/chat-debug-log", () => ({ logChatDebug: () => {} }));
  const stateQueries: Record<string, unknown>[] = [];
  mock.module("@/lib/rpc", () => ({
    rpc: {
      api: {
        auth: {
          account: {
            oauth: {
              state: {
                get: async (args: { query: Record<string, unknown> }) => {
                  stateQueries.push(args.query);
                  return {
                    status: 200,
                    data: { success: true, message: "", data: "state-1" },
                  };
                },
              },
            },
          },
        },
      },
    },
  }));
  mock.module("@/lib/validation/auth", () => ({
    registerChecker: {},
    registerSchema: {},
  }));
  mock.module("@/lib/validation/helpers", () => ({
    formDefaults: () => ({}),
    safeParse: () => ({ success: true }),
  }));
  mock.module("@hookform/resolvers/typebox", () => ({
    typeboxResolver: () => ({}),
  }));
  const values = {
    username: "tester",
    email: "",
    password: "password123",
    verification_code: "",
    aff_code: "",
  };
  const form = {
    control: {},
    getValues: (key: keyof typeof values) => values[key],
    watch: (key?: keyof typeof values) => (key ? values[key] : values),
    setValue: () => {},
    handleSubmit:
      (callback: (data: typeof values) => unknown) => (event: Event) => {
        event.preventDefault();
        return callback(values);
      },
  };
  mock.module("react-hook-form", () => ({ useForm: () => form }));
  mock.module("@marsidev/react-turnstile", () => ({ Turnstile: () => null }));
  let authed: unknown = null;
  const registered: { body: Record<string, unknown> }[] = [];
  mock.module("@/hooks/auth/auth-hook", () => ({
    useAuthQuery: () => ({ data: authed }),
    useSendVerificationMutation: () =>
      useMutation({ mutationFn: async () => null }),
    useRegisterMutation: () =>
      useMutation({
        mutationFn: async (args: (typeof registered)[number]) => {
          registered.push(args);
          return null;
        },
      }),
  }));
  mock.module("@/hooks/ui/use-hydrated", () => ({ useHydrated: () => true }));
  // Reactive like the real useSyncExternalStore-backed hook.
  let palette = "mono";
  const appliedPalettes: string[] = [];
  const paletteListeners = new Set<() => void>();
  mock.module("@/lib/theme/wanmo-palette", () => ({
    useWanmoPalette: () => [
      useSyncExternalStore(
        (listener) => {
          paletteListeners.add(listener);
          return () => paletteListeners.delete(listener);
        },
        () => palette,
      ),
      (next: string) => {
        appliedPalettes.push(next);
        palette = next;
        paletteListeners.forEach((listener) => listener());
      },
    ],
  }));

  const { AttributionCapture, resetAttributionCaptureForTests } =
    await import("../../src/components/pages/auth/attribution-capture");
  const { AffiliateCapture } =
    await import("../../src/components/pages/auth/affiliate-capture");
  const { RegisterForm } =
    await import("../../src/components/pages/auth/register-form");
  const { OAuthButtons } =
    await import("../../src/components/pages/auth/oauth-buttons");
  const { PaletteSwitcher } =
    await import("../../src/components/toggle/palette-switcher");
  const { GetStartedLink } =
    await import("../../src/components/elements/brand/get-started-link");
  const { LoginLink } =
    await import("../../src/components/elements/brand/login-link");
  const {
    readAttributionCookie,
    serializeAttributionForQuery,
    toAttributionPayload,
  } = await import("../../src/lib/attribution");

  const container = document.getElementById("root")!;
  let root = createRoot(container);
  const tick = async () => {
    await act(async () => {
      await Bun.sleep(5);
    });
  };
  async function render(node: ReactNode) {
    await act(async () => root.unmount());
    root = createRoot(container);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>{node}</QueryClientProvider>,
      ),
    );
    await tick();
  }
  async function rerender(node: ReactNode) {
    const client = new QueryClient();
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>{node}</QueryClientProvider>,
      ),
    );
    await tick();
  }
  const click = async (el: Element | null | undefined) => {
    assert.ok(el, "missing element");
    await act(async () => {
      (el as HTMLElement).click();
    });
    await tick();
  };
  const reset = () => {
    tracked.length = 0;
    historyCalls.length = 0;
    cookieWrites.length = 0;
  };

  // ---- 1. AttributionCapture never rewrites the URL ----
  const landing =
    "https://wanmo.ai/en/pricing?utm_source=Reddit&utm_medium=paid_social&utm_campaign=q4&gclid=G1&fbclid=F1&rdt_cid=R1";
  navigate(landing);
  pathname = "/en/pricing";
  referrer = "https://www.reddit.com/r/LocalLLaMA";
  resetAttributionCaptureForTests();
  await render(<AttributionCapture />);
  assert.deepEqual(historyCalls, [], "capture must not touch history");
  assert.equal(loc.href, landing, "utm_* and click ids stay in the URL");
  assert.equal(
    loc.search,
    "?utm_source=Reddit&utm_medium=paid_social&utm_campaign=q4&gclid=G1&fbclid=F1&rdt_cid=R1",
  );
  assert.equal(container.innerHTML, "", "zero visual output");
  const landed = readAttributionCookie()!;
  assert.ok(landed, "wanmo_attr written");
  assert.equal(landed.first.utm_source, "reddit");
  assert.equal(landed.first.click_id_type, "gclid");
  assert.equal(landed.first.click_id, "G1");
  assert.equal(landed.first.referrer_host, "www.reddit.com");
  assert.equal(landed.first.landing_path, "/en/pricing");
  assert.ok(cookieWrites[0].includes("Max-Age=7776000"));
  assert.ok(cookieWrites[0].includes("SameSite=Lax"));
  assert.ok(cookieWrites[0].includes("Secure"));

  // Internal SPA navigation: referrer still reads reddit, URL has no signal.
  reset();
  navigate("https://wanmo.ai/en/models");
  pathname = "/en/models";
  await rerender(<AttributionCapture />);
  assert.deepEqual(cookieWrites, [], "internal navigation writes nothing");
  assert.deepEqual(readAttributionCookie(), landed);

  // A later campaign link on the same page load moves last only.
  reset();
  navigate("https://wanmo.ai/en/models?utm_source=bing&msclkid=M9");
  pathname = "/en/models/x";
  await rerender(<AttributionCapture />);
  const moved = readAttributionCookie()!;
  assert.deepEqual(moved.first, landed.first, "first is write-once");
  assert.equal(moved.last.utm_source, "bing");
  assert.equal(moved.last.click_id_type, "msclkid");
  assert.equal(moved.last.landing_path, "/en/models");
  assert.deepEqual(historyCalls, []);

  // A fresh page load from a direct revisit leaves both touches alone.
  reset();
  resetAttributionCaptureForTests();
  referrer = "";
  navigate("https://wanmo.ai/en");
  pathname = "/en";
  await render(<AttributionCapture />);
  assert.deepEqual(cookieWrites, []);
  assert.deepEqual(readAttributionCookie(), moved);

  // ---- 2. AffiliateCapture keeps its aff behavior, independent of wanmo_attr ----
  affParam = "AFF123";
  await render(
    <>
      <AffiliateCapture />
      <AttributionCapture />
    </>,
  );
  assert.deepEqual(affCookies, [["aff", "AFF123"]]);
  assert.deepEqual(affSetter, [null], "only aff is cleaned from the URL");
  assert.deepEqual(readAttributionCookie(), moved);
  affParam = null;

  // ---- 3. Registration sends attribution and reports signup_complete ----
  status = { turnstile_check: false, email_verification: false };
  const submit = async () => {
    await act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    await tick();
  };
  reset();
  await render(<RegisterForm />);
  await submit();
  assert.equal(registered.length, 1);
  assert.deepEqual(
    registered[0].body.attribution,
    toAttributionPayload(moved),
    "register body carries the cookie's attribution",
  );
  assert.equal(registered[0].body.username, "tester");
  assert.deepEqual(redirects, ["/login"]);
  assert.deepEqual(tracked, [
    [
      "signup_complete",
      { method: "password", provider: "password", utm_source: "bing" },
    ],
  ]);
  for (const [, data] of tracked)
    for (const key of ["email", "username", "password"])
      assert.ok(!(key in (data ?? {})), `no ${key} in analytics`);

  // No cookie: no attribution key, utm_source falls back to direct.
  reset();
  registered.length = 0;
  const savedJar = jar;
  jar = {};
  await render(<RegisterForm />);
  await submit();
  assert.equal(registered.length, 1);
  assert.ok(!("attribution" in registered[0].body), "omitted without cookie");
  assert.deepEqual(tracked, [
    [
      "signup_complete",
      { method: "password", provider: "password", utm_source: "direct" },
    ],
  ]);

  // A garbage cookie never blocks the signup.
  reset();
  registered.length = 0;
  jar = { wanmo_attr: "%7Bnot-json" };
  await render(<RegisterForm />);
  await submit();
  assert.equal(registered.length, 1);
  assert.ok(!("attribution" in registered[0].body));
  jar = savedJar;

  // ---- 4. OAuth start passes the compact attr query ----
  const oauthStatus = { github_oauth: true, github_client_id: "cid" };
  await render(
    <OAuthButtons status={oauthStatus as never} termsVariant="register" />,
  );
  await click(container.querySelector("button"));
  const attr = stateQueries.at(-1)!.attr;
  assert.equal(attr, serializeAttributionForQuery(moved));
  assert.ok(typeof attr === "string");
  assert.ok(new TextEncoder().encode(attr).length <= 1500);
  assert.equal(stateQueries.at(-1)!.provider, "github");
  assert.equal(assigned.length, 1, "OAuth redirect still happens");

  jar = {};
  await render(
    <OAuthButtons status={oauthStatus as never} termsVariant="register" />,
  );
  await click(container.querySelector("button"));
  assert.equal(stateQueries.at(-1)!.attr, undefined, "attr omitted");
  assert.equal(assigned.length, 2);
  jar = savedJar;

  // ---- 5. Palette switch reports green as phosphor, only on change ----
  reset();
  palette = "mono";
  await render(<PaletteSwitcher />);
  const swatches = [...container.querySelectorAll("button[role=radio]")];
  assert.equal(swatches.length, 3);
  await click(swatches[2]);
  await click(swatches[2]);
  await click(swatches[1]);
  assert.deepEqual(appliedPalettes, ["green", "green", "blue"]);
  assert.deepEqual(tracked, [
    ["palette_switch", { palette: "phosphor" }],
    ["palette_switch", { palette: "blue" }],
  ]);

  // ---- 6. Register CTAs report their location (logged out only) ----
  reset();
  authed = null;
  await render(<GetStartedLink ctaLocation="hero" />);
  await click(container.querySelector("a"));
  await render(<LoginLink ctaLocation="navbar">go</LoginLink>);
  await click(container.querySelector("a"));
  await render(<LoginLink>plain login</LoginLink>);
  await click(container.querySelector("a"));
  assert.deepEqual(tracked, [
    ["cta_register_click", { location: "hero" }],
    ["cta_register_click", { location: "navbar" }],
  ]);
  assert.ok(
    !container.querySelector("a")!.hasAttribute("ctaLocation") &&
      !container.querySelector("a")!.hasAttribute("ctalocation"),
    "ctaLocation never reaches the DOM",
  );
  reset();
  authed = { id: 1 };
  await render(<GetStartedLink ctaLocation="hero" />);
  assert.equal(
    container.querySelector("a")!.getAttribute("href"),
    "/dashboard",
  );
  await click(container.querySelector("a"));
  assert.deepEqual(tracked, [], "signed-in users are not signup CTAs");

  await act(async () => root.unmount());
  console.log(
    "Attribution component checks passed: URL preserved, first/last touches, aff intact, register attribution + signup_complete, OAuth attr, palette_switch, register CTAs.",
  );
}
