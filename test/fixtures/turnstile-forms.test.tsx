import { mock } from "bun:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { act, useImperativeHandle, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";

if (process.env.TURNSTILE_FORM_FIXTURE === "1") {
  const { window } = parseHTML(
    "<html><body><div id='root'></div></body></html>",
  );
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  let status = {
    register_enabled: true,
    turnstile_check: true,
    turnstile_site_key: "site-key",
    email_verification: true,
  };
  const values = {
    username: "tester",
    email: " test@example.com ",
    password: "password123",
    verification_code: "123456",
  };
  let widget: Record<string, (value?: string) => void>;
  let resets = 0;
  let sent: { query: { email: string; turnstile?: string } }[] = [];
  let registered: { body: { turnstile?: string } }[] = [];
  let response: "success" | "rejected" | "network" = "success";
  let release: (() => void) | undefined;
  let delay = false;
  let redirects: string[] = [];
  Object.defineProperty(window, "location", {
    value: { replace: (path: string) => redirects.push(path) },
    configurable: true,
  });
  let notices: string[] = [];
  const timers = new Set<() => void>();
  const nativeTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((
    callback: () => void,
    ms: number,
    ...args: unknown[]
  ) => {
    if (ms === 1000) {
      timers.add(callback);
      return callback;
    }
    return nativeTimeout(callback, ms, ...args);
  }) as typeof setTimeout;
  const nativeClear = globalThis.clearTimeout;
  globalThis.clearTimeout = ((id: unknown) => {
    if (typeof id === "function") timers.delete(id as () => void);
    else nativeClear(id as ReturnType<typeof setTimeout>);
  }) as typeof clearTimeout;

  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  mock.module("@/components/elements/form/my-form-input", () => ({
    MyFormInput: () => null,
  }));
  mock.module("@/components/pages/auth/oauth-buttons", () => ({
    OAuthButtons: () => null,
    buildOAuthAuthorizeUrl: () => "",
  }));
  mock.module("@/components/pages/auth/email-link-form", () => ({
    EmailLinkForm: () => null,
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
      ...props
    }: Record<string, unknown>) => (
      <button {...props}>{children as ReactNode}</button>
    ),
  }));
  mock.module("@/components/ui/form", () => ({ Form: Box }));
  mock.module("@/components/ui/glass-auth-card", () => ({
    GlassAuthCard: Box,
    AuthCardSkeleton: Box,
  }));
  mock.module("@/components/ui/card", () => ({
    Card: Box,
    CardContent: Box,
    CardHeader: Box,
    CardTitle: Box,
  }));
  mock.module("@/components/ui/confirm", () => ({ confirm: async () => true }));
  mock.module("@/components/ui/icon", () => ({ Icon: () => null }));
  mock.module("@/components/ui/label", () => ({ Label: Box }));
  mock.module("@/components/ui/separator", () => ({ Separator: () => null }));
  mock.module("@/components/ui/tooltip", () => ({
    Tooltip: Box,
    TooltipTrigger: Box,
    TooltipContent: Box,
  }));
  mock.module("@/hooks/ops/status-hook", () => ({
    useStatusQuery: () => ({ data: status }),
  }));
  mock.module("next-intl", () => ({
    useLocale: () => "en",
    useTranslations: () => (key: string) => key,
  }));
  mock.module("nuqs", () => ({ useQueryState: () => [null, () => {}] }));
  mock.module("sonner", () => ({
    toast: {
      success: (message: string) => notices.push(message),
      error: () => {},
    },
  }));
  mock.module("@/i18n/navigation", () => ({
    Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
    localeUrl: (locale: string, path: string) => "/" + locale + path,
  }));
  mock.module("cookies-next/client", () => ({
    getCookie: () => undefined,
    deleteCookie: () => {},
  }));
  mock.module("@/lib/config/constants", () => ({
    AFF_CODE_KEY: "aff",
    APP_VALUES: {},
    ATTRIBUTION_COOKIE: "wanmo_attr",
    ATTRIBUTION_MAX_AGE: 7776000,
    RESEND_COOLDOWN_SECONDS: 60,
    msg: (key: string) => key,
    UID_ALPHABET: "abc",
  }));
  mock.module("@/lib/utils/client", () => ({
    extractErrorDetail: String,
    copyText: () => {},
  }));
  mock.module("@/lib/utils/chat-debug-log", () => ({ logChatDebug: () => {} }));
  mock.module("@/lib/rpc", () => ({ rpc: {} }));
  mock.module("@/lib/validation/auth", () => ({
    registerChecker: {},
    registerSchema: {},
  }));
  mock.module("@/lib/validation/settings", () => ({ emailBindSchema: {} }));
  mock.module("@/lib/validation/helpers", () => ({
    formDefaults: () => ({}),
    safeParse: () => ({ success: true }),
  }));
  mock.module("@hookform/resolvers/typebox", () => ({
    typeboxResolver: () => ({}),
  }));
  const form = {
    control: {},
    getValues: (key: keyof typeof values) => values[key],
    watch: (key?: keyof typeof values) => (key ? values[key] : values),
    setValue: () => {},
    reset: () => {},
    handleSubmit:
      (callback: (data: typeof values) => unknown) => (event: Event) => {
        event.preventDefault();
        return callback(values);
      },
  };
  mock.module("react-hook-form", () => ({ useForm: () => form }));
  const { DEFAULT_SCRIPT_ID } = await import("@marsidev/react-turnstile");
  mock.module("@marsidev/react-turnstile", () => ({
    DEFAULT_SCRIPT_ID,
    Turnstile: (props: Record<string, unknown>) => {
      widget = props as typeof widget;
      useImperativeHandle(props.ref, () => ({
        reset: () => {
          resets++;
        },
      }));
      return <div data-widget="turnstile" />;
    },
  }));

  // Exercise the real response-envelope check, including HTTP 200 success:false.
  const { handleElysia } = await import("../../src/lib/utils/base");
  async function request() {
    if (delay)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    if (response === "network") throw new Error("network failure");
    return handleElysia({
      status: 200,
      data: {
        success: response === "success",
        message: "verification rejected",
      },
    });
  }
  function useVerification() {
    return useMutation({
      mutationFn: async (args: (typeof sent)[number]) => {
        sent.push(args);
        return request();
      },
    });
  }
  let signedIn = true;
  mock.module("@/hooks/auth/auth-hook", () => ({
    useAuthQuery: () => ({ data: signedIn ? { id: 1, email: "" } : null }),
    useSendVerificationMutation: useVerification,
    useRegisterMutation: () =>
      useMutation({
        mutationFn: async (args: (typeof registered)[number]) => {
          registered.push(args);
          return request();
        },
      }),
  }));
  mock.module("@/hooks/auth/settings-hook", () => ({
    useSendSettingsVerificationMutation: useVerification,
    useBindEmailMutation: () => useMutation({ mutationFn: request }),
    useUnbindOAuthMutation: () => useMutation({ mutationFn: request }),
  }));
  const { RegisterForm } =
    await import("../../src/components/pages/auth/register-form");
  const { AccountCard } =
    await import("../../src/components/pages/sidebar/settings/account-card");
  const container = document.getElementById("root")!;
  let root = createRoot(container);
  const tick = async () => {
    await act(async () => {
      await Bun.sleep(5);
    });
  };
  const button = (label: string) => {
    const found = [...container.querySelectorAll("button")].find(
      (el) => el.textContent === label,
    );
    assert.ok(found, `Missing button ${label}`);
    return found as HTMLButtonElement;
  };
  const click = async (el: HTMLElement) => {
    await act(async () => {
      el.click();
    });
    await tick();
  };
  const event = async (name: string, token?: string) => {
    await act(async () => widget[name](token));
  };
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
  async function mount(kind: "register" | "account") {
    await act(async () => root.unmount());
    root = createRoot(container);
    sent = [];
    registered = [];
    notices = [];
    redirects = [];
    resets = 0;
    timers.clear();
    response = "success";
    delay = false;
    const client = new QueryClient({
      defaultOptions: {
        mutations: { retry: false },
        queries: { gcTime: Infinity },
      },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          {kind === "register" ? <RegisterForm /> : <AccountCard />}
        </QueryClientProvider>,
      ),
    );
    if (kind === "account") await click(button("SETTINGS.ACCOUNT.BIND_EMAIL"));
  }
  async function expireCooldown() {
    for (let i = 0; i < 60; i++) {
      await act(async () => {
        const callbacks = [...timers];
        timers.clear();
        callbacks.forEach((callback) => callback());
      });
    }
  }

  for (const kind of ["register", "account"] as const) {
    const sendButton = () =>
      button(
        kind === "register"
          ? sent.length
            ? "AUTH.VERIFICATION.RESEND"
            : "AUTH.VERIFICATION.SEND_CODE"
          : "SETTINGS.ACCOUNT.SEND_CODE",
      );
    status = {
      register_enabled: true,
      turnstile_check: true,
      turnstile_site_key: "site-key",
      email_verification: true,
    };
    await mount(kind);
    assert.equal(sendButton().disabled, true, `${kind}: requires verification`);
    if (kind === "register") {
      await submit();
      assert.equal(registered.length, 0);
    }
    if (kind === "register") {
      const script = widget.scriptOptions as unknown as { onError: () => void };
      await act(async () => script.onError());
      assert.equal(sendButton().disabled, true);
      assert.equal(button("MAIN.ACTIONS.TRY_AGAIN").type, "button");
      await event("onSuccess", "recovered");
      assert.equal(container.querySelector('[role="alert"]'), null);
    }
    for (const name of ["onExpire", "onError", "onTimeout"]) {
      await event("onSuccess", "expired-token");
      assert.equal(sendButton().disabled, false);
      await event(name);
      assert.equal(
        sendButton().disabled,
        true,
        `${kind}: ${name} clears token`,
      );
    }
    for (const failure of ["rejected", "network"] as const) {
      response = failure;
      await event("onSuccess", `token-${failure}`);
      // The registration label remains SEND_CODE after an unsuccessful request.
      await click(
        button(
          kind === "register"
            ? "AUTH.VERIFICATION.SEND_CODE"
            : "SETTINGS.ACCOUNT.SEND_CODE",
        ),
      );
      assert.equal(sent.at(-1)!.query.turnstile, `token-${failure}`);
      assert.equal(notices.length, 0);
      assert.ok(!container.textContent!.includes("60s"));
      assert.equal(
        button(
          kind === "register"
            ? "AUTH.VERIFICATION.SEND_CODE"
            : "SETTINGS.ACCOUNT.SEND_CODE",
        ).disabled,
        true,
      );
    }
    response = "success";
    await event("onSuccess", "token-first-send");
    await click(
      button(
        kind === "register"
          ? "AUTH.VERIFICATION.SEND_CODE"
          : "SETTINGS.ACCOUNT.SEND_CODE",
      ),
    );
    assert.equal(sent.at(-1)!.query.email, "test@example.com");
    if (kind === "account") {
      assert.deepEqual(notices, ["SETTINGS.ACCOUNT.CODE_SENT"]);
    }
    assert.equal(resets, 3, `${kind}: every completed request resets widget`);
    await expireCooldown();
    assert.equal(
      sendButton().disabled,
      true,
      `${kind}: consumed token cannot resend`,
    );
    if (kind === "register") {
      await submit();
      assert.equal(registered.length, 0, "send consumes registration token");
    }
    await event("onSuccess", "token-resend");
    await click(sendButton());
    assert.equal(sent.at(-1)!.query.turnstile, "token-resend");
    await expireCooldown();
    if (kind === "register") {
      await event("onSuccess", "token-register-fail");
      response = "rejected";
      await submit();
      assert.equal(redirects.length, 0);
      assert.equal(button("AUTH.REGISTER.BUTTON").disabled, true);
      await event("onSuccess", "token-register-success");
      response = "success";
      await submit();
      assert.deepEqual(redirects, ["/en/login"]);
      assert.equal(registered.at(-1)!.body.turnstile, "token-register-success");
      assert.equal(button("AUTH.REGISTER.BUTTON").disabled, true);
    }
    // Hold a request open to verify pending-state protection and fresh-token retry.
    await mount(kind);
    await event("onSuccess", "token-pending");
    delay = true;
    await click(sendButton());
    assert.equal(
      container.querySelector("button[type=button]")!.hasAttribute("disabled"),
      true,
    );
    if (kind === "register") {
      await submit();
      assert.equal(registered.length, 0);
    }
    delay = false;
    await act(async () => release!());
    await tick();

    status.turnstile_check = false;
    await mount(kind);
    assert.equal(sendButton().disabled, false);
    assert.equal(container.querySelector("[data-widget]"), null);
    await click(sendButton());
    assert.equal(sent[0].query.turnstile, undefined);
    if (kind === "register") {
      await submit();
      assert.equal(registered.length, 1);
    }

    status = { ...status, turnstile_check: true, turnstile_site_key: "" };
    await mount(kind);
    assert.equal(sendButton().disabled, true);
    assert.equal(
      container.querySelector("[role=alert]")!.textContent,
      "AUTH.VERIFICATION.UNAVAILABLE",
    );
  }
  status = {
    ...status,
    register_enabled: false,
    turnstile_site_key: "site-key",
  };
  await mount("register");
  assert.equal(container.querySelector('input[type="email"]'), null);
  signedIn = false;
  await mount("register");
  assert.ok(container.querySelector('input[type="email"]'));
  assert.equal(container.querySelector('input[type="password"]'), null);
  assert.equal(button("AUTH.WAITLIST.JOIN").disabled, true);
  await event("onSuccess", "waitlist-token");
  assert.equal(button("AUTH.WAITLIST.JOIN").disabled, false);
  await act(async () => root.unmount());
  console.log(
    "Turnstile form checks passed: registration and binding, expiry/error/timeout, HTTP 200 rejection, network failure, resend, pending requests, disabled and missing-key settings.",
  );
}
