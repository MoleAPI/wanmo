import { mock } from "bun:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { act, useImperativeHandle, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import en from "../../public/i18n/en.json";
import zh from "../../public/i18n/zh-CN.json";

if (process.env.ENTERPRISE_PAGE_FIXTURE === "1") {
  const { window } = parseHTML(
    "<html><body><div id='root'></div></body></html>",
  );
  let reduceMotion = false;
  let focused = "";
  let scrolls: { id: string; behavior: string }[] = [];
  Object.assign(window, {
    matchMedia: () => ({ matches: reduceMotion }),
  });
  Object.assign(window.HTMLElement.prototype, {
    focus(this: HTMLElement) {
      focused = this.id;
    },
    scrollIntoView(this: HTMLElement, options: { behavior: string }) {
      scrolls.push({ id: this.id, behavior: options.behavior });
    },
  });
  // React decides once, at import, whether the DOM has an `input` event.
  Object.assign(window.document, { oninput: null });
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  // So the client renderer is loaded only now, with the DOM in place.
  const { createRoot } = await import("react-dom/client");

  type Locale = "en" | "zh-CN";
  let locale: Locale = "en";
  const messages = () => (locale === "en" ? en : zh);

  let status: { data?: object; isPending: boolean } = {
    data: { turnstile_check: true, turnstile_site_key: "site-key" },
    isPending: false,
  };
  let widget: Record<string, unknown> = {};
  let resets = 0;
  let submissions: Record<string, unknown>[] = [];
  let answer: Record<string, unknown> = { result: "sent" };
  let release: (() => void) | undefined;
  let hold = false;
  let events: [string, Record<string, unknown>][] = [];

  mock.module("next-intl/server", () => ({
    getTranslations: async () =>
      createTranslator({ locale, messages: messages() }),
  }));
  mock.module("@/components/ui/icon", () => ({ Icon: () => null }));
  mock.module("@/i18n/navigation", () => ({
    Link: (props: {
      href: string | { pathname: string };
      className?: string;
      children: ReactNode;
    }) => (
      <a
        className={props.className}
        href={typeof props.href === "string" ? props.href : props.href.pathname}
      >
        {props.children}
      </a>
    ),
  }));
  mock.module("@/hooks/ops/status-hook", () => ({
    useStatusQuery: () => status,
  }));
  mock.module("@/hooks/models/pricing-hook", () => ({
    usePricingCatalogQuery: () => ({ data: undefined, isPending: false }),
  }));
  mock.module("@/hooks/ops/contact-hook", () => ({
    submitEnterpriseContact: async (body: Record<string, unknown>) => {
      submissions.push(body);
      if (hold)
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      return answer;
    },
  }));
  mock.module("@/lib/analytics", () => ({
    trackEvent: (name: string, props: Record<string, unknown>) => {
      events.push([name, props]);
    },
  }));
  mock.module("@marsidev/react-turnstile", () => ({
    Turnstile: (props: Record<string, unknown>) => {
      widget = props;
      useImperativeHandle(props.ref as never, () => ({
        reset: () => {
          resets++;
        },
      }));
      return <div data-widget="turnstile" />;
    },
  }));

  const { Enterprise } =
    await import("../../src/components/pages/navbar/enterprise/enterprise");
  const { enterpriseModelCount } =
    await import("../../src/components/pages/navbar/enterprise/model-count");

  const page = async (count: number | null) => (
    <NextIntlClientProvider
      locale={locale}
      messages={messages()}
      timeZone="UTC"
    >
      {await Enterprise({ modelCount: enterpriseModelCount(count) })}
    </NextIntlClientProvider>
  );
  const text = (html: string) =>
    html
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, " ")
      .trim();

  // ---- Server HTML: E01 to E09, both languages -------------------------
  for (const current of ["en", "zh-CN"] as const) {
    locale = current;
    const html = renderToString(await page(120));
    const body = text(html);
    const own = current === "en" ? en.ENTERPRISE : zh.ENTERPRISE;

    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${current}: one h1`);
    assert.ok(html.includes(`>${own.HERO.TITLE}</h1>`));
    assert.equal(html.match(/<details/g)?.length, 10, `${current}: ten FAQ`);
    for (let n = 1; n <= 10; n++) {
      const faq: Record<string, string> = own.FAQ;
      assert.ok(body.includes(faq[`Q${n}`]), `${current}: FAQ Q${n}`);
      // Answers are in the server HTML even though <details> is closed.
      if (n > 1) assert.ok(body.includes(faq[`A${n}`]), `${current}: A${n}`);
    }
    for (const anchor of [
      "overview",
      "pricing-glance",
      "enterprise-pricing",
      "scale",
      "teams",
      "models",
      "security",
      "faq",
      "contact",
    ])
      assert.ok(html.includes(`id="${anchor}"`), `${current}: #${anchor}`);

    for (const copy of [
      own.HERO.EYEBROW.replace("{appName}", "Wanmo"),
      own.HERO.CTA_PRIMARY,
      own.HERO.CTA_SECONDARY,
      own.HERO.FACT_BONUS,
      own.HERO.FACT_INVOICE,
      own.HERO.FACT_PAYG,
      own.HERO.NOTE,
      own.GLANCE.TITLE,
      own.GLANCE.FOOTNOTE,
      own.GLANCE.CTA,
      own.GLANCE.UNAVAILABLE,
      // The one commercial policy, word for word, and its two cards.
      own.PRICING.BODY,
      own.PRICING.BONUS_TITLE,
      own.PRICING.BONUS_BODY,
      own.PRICING.BELOW_TITLE,
      own.PRICING.BELOW_BODY,
      own.PRICING.DEDICATED_TITLE,
      own.PRICING.DEDICATED_STATUS,
      own.PRICING.CTA,
      own.SCALE.AVAILABLE_BODY,
      own.SCALE.ASSESS_BODY,
      own.SCALE.PLANNED_BODY,
      own.SCALE.BOUNDARY,
      own.STATUS.AVAILABLE,
      own.STATUS.PLANNED,
      own.STATUS.CONFIRM,
      own.TEAMS.ENGINEERING_TITLE,
      own.TEAMS.FINANCE_PLANNED,
      own.TEAMS.SECURITY_BODY,
      own.TEAMS.PROCUREMENT_BODY,
      own.MODELS.CTA_MODELS,
      own.MODELS.CTA_DOCS,
      own.SECURITY.COMPLIANCE_BODY,
      own.SECURITY.LINK_PRIVACY,
      own.SECURITY.LINK_TERMS,
      own.CONTACT.TITLE,
      own.CONTACT.SUBMIT,
      own.CONTACT.NOTE,
    ])
      assert.ok(body.includes(copy), `${current}: missing "${copy}"`);

    // The live count, as the catalog gives it: hero, models heading, FAQ.
    assert.equal(
      body.match(/\b120\b/g)?.length,
      3,
      `${current}: live count three times`,
    );
    assert.ok(
      !/\d\+\s*(models|\u6a21\u578b)/i.test(body),
      `${current}: no "N+ models" floor`,
    );
    assert.ok(!body.includes("{"), `${current}: no unformatted placeholder`);
    assert.ok(!body.includes("ENTERPRISE."), `${current}: no bare key`);

    // Planned items are marked inside their own card, in words.
    const finance = html.slice(html.indexOf(own.TEAMS.FINANCE_TITLE));
    assert.ok(
      finance.indexOf(own.STATUS.PLANNED) <
        finance.indexOf(own.TEAMS.SECURITY_TITLE),
      `${current}: planned badge inside the finance card`,
    );
    const procurement = html.slice(html.indexOf(own.TEAMS.PROCUREMENT_TITLE));
    assert.ok(
      procurement.indexOf(own.STATUS.CONFIRM) <
        procurement.indexOf(own.TEAMS.PROCUREMENT_BODY),
      `${current}: confirmation badge inside the procurement card`,
    );

    // The only percentage on the page is the policy's 5%, and the policy
    // sentence is in the pricing section and in the FAQ.
    assert.deepEqual(
      [...new Set(body.match(/\d+(\.\d+)?\s?%/g) ?? [])],
      ["5%"],
      `${current}: only the 5% of the policy`,
    );
    assert.equal(
      body.split(own.PRICING.BODY).length - 1,
      2,
      `${current}: the policy sentence twice (pricing lead, FAQ)`,
    );
    assert.ok(body.includes("\u00a510,000"), `${current}: the threshold`);
    // Purged for good: pool routing and licence talk.
    assert.ok(
      !/AGPL|\u5355\u6c60|shared pool|priority routing|open[- ]source|source code|\u5f00\u6e90|\u6e90\u7801|github\.com/i.test(
        html,
      ),
      `${current}: no pool routing, AGPL or source link`,
    );
    assert.ok(
      !/SOC ?2|HIPAA|ISO ?\d|zero data retention|零数据保留|never used for training|不用于训练/i.test(
        html,
      ),
      `${current}: no compliance claim`,
    );
    assert.ok(!html.includes('href="#"'), `${current}: no dead link`);

    for (const href of [
      "/pricing",
      "/models",
      "/docs/integrations",
      "/privacy",
      "/terms",
      "#contact",
    ])
      assert.ok(html.includes(`href="${href}"`), `${current}: link ${href}`);
    assert.equal(
      html.match(/href="#contact"/g)?.length,
      4,
      `${current}: hero, two pricing cards and teams lead to the form`,
    );
  }

  // A smaller catalog shows its number; an unreadable one shows none.
  locale = "en";
  const small = text(renderToString(await page(42)));
  assert.ok(small.includes("42 models") && !small.includes("87"));
  const unknown = text(renderToString(await page(null)));
  assert.ok(
    unknown.includes("Leading multimodal models for different workloads"),
  );
  assert.ok(unknown.includes("with leading multimodal models to choose from"));
  assert.ok(!unknown.includes("87"));

  // ---- Interaction ------------------------------------------------------
  const container = window.document.getElementById("root")!;
  let root = createRoot(container);
  const tick = async () => {
    await act(async () => {
      await Bun.sleep(5);
    });
  };
  async function mount() {
    await act(async () => root.unmount());
    root = createRoot(container);
    events = [];
    submissions = [];
    resets = 0;
    scrolls = [];
    focused = "";
    hold = false;
    answer = { result: "sent" };
    const tree = await page(120);
    await act(async () => root.render(tree));
    await tick();
  }
  const byId = <T extends HTMLElement>(id: string) => {
    const found = window.document.getElementById(id);
    assert.ok(found, `Missing #${id}`);
    return found as unknown as T;
  };
  const click = async (el: { click: () => void }) => {
    await act(async () => el.click());
    await tick();
  };
  // React tracks `value` on the node itself, so the change goes through the
  // prototype setter, the way a browser's own input does.
  const nativeSet = (el: object, key: "value" | "checked", next: unknown) => {
    let proto = Object.getPrototypeOf(el);
    while (proto && !Object.getOwnPropertyDescriptor(proto, key)?.set)
      proto = Object.getPrototypeOf(proto);
    // linkedom keeps `checked` as a plain property, with nothing to bypass.
    if (!proto) Object.assign(el, { [key]: next });
    else Object.getOwnPropertyDescriptor(proto, key)!.set!.call(el, next);
  };
  const type = async (id: string, value: string) => {
    const el = byId<HTMLInputElement>(id);
    // The DOM shim does not default an input's type to "text", and React
    // only listens for typing on input types it knows.
    if (el.nodeName === "INPUT" && !el.getAttribute("type"))
      el.setAttribute("type", "text");
    await act(async () => {
      nativeSet(el, "value", value);
      el.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  };
  const choose = async (id: string, value: string) => {
    const el = byId<HTMLSelectElement>(id);
    await act(async () => {
      // Selecting one option deselects the rest, as in a browser.
      const option = el.querySelector(`option[value="${value}"]`);
      assert.ok(option, `Missing option ${value}`);
      (option as HTMLOptionElement).selected = true;
      el.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
  };
  const box = (value: string) => {
    const found = container.querySelector(
      `input[name="interests"][value="${value}"]`,
    );
    assert.ok(found, `Missing interest ${value}`);
    return found as unknown as HTMLInputElement;
  };
  const toggle = async (el: HTMLInputElement) => {
    await act(async () => {
      nativeSet(el, "checked", !el.checked);
      el.dispatchEvent(new window.Event("click", { bubbles: true }));
    });
  };
  const checked = () =>
    [...container.querySelectorAll('input[name="interests"]')]
      .filter((el) => (el as unknown as HTMLInputElement).checked)
      .map((el) => el.getAttribute("value"));
  const cta = (index: number) => {
    const links = container.querySelectorAll('a[href="#contact"]');
    assert.ok(links[index], `Missing CTA ${index}`);
    return links[index] as unknown as HTMLAnchorElement;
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
  const liveRegion = () =>
    container.querySelector('[role="status"]')?.textContent ?? "";
  const submitButton = () =>
    container.querySelector('button[type="submit"]') as unknown as
      HTMLButtonElement | undefined;
  const token = async (value: string) => {
    await act(async () => (widget.onSuccess as (t: string) => void)(value));
  };
  const named = (name: string) => events.filter(([event]) => event === name);
  const fill = async () => {
    await type("enterprise-name", "  Avery Buyer ");
    await type("enterprise-email", "buyer@example.com");
    await type("enterprise-company", "Example Company");
    await choose("enterprise-region", "other");
    await choose("enterprise-monthlySpend", "5000_19999");
    await type(
      "enterprise-message",
      "Three models, a monthly quote and procurement documents.",
    );
    const consent = byId<HTMLInputElement>("enterprise-consent");
    await act(async () => {
      nativeSet(consent, "checked", true);
      consent.dispatchEvent(new window.Event("click", { bubbles: true }));
    });
  };

  await mount();
  assert.deepEqual(named("enterprise_view"), [
    ["enterprise_view", { locale: "en", source: "enterprise" }],
  ]);
  assert.deepEqual(checked(), [], "nothing pre-selected on load");
  assert.equal(widget.siteKey, "site-key");
  assert.deepEqual(widget.options, { action: "enterprise_contact" });

  // Hero CTA: scrolls, focuses the form heading, ticks volume pricing.
  await click(cta(0));
  assert.deepEqual(checked(), ["volume_pricing"]);
  assert.equal(focused, "enterprise-contact-heading");
  assert.deepEqual(scrolls, [
    { id: "enterprise-contact-heading", behavior: "smooth" },
  ]);
  assert.deepEqual(named("enterprise_cta_click"), [
    [
      "enterprise_cta_click",
      { locale: "en", cta: "hero", source: "enterprise" },
    ],
  ]);
  assert.equal(submissions.length, 0, "a CTA never submits");

  // Reduced motion: no smooth scrolling.
  reduceMotion = true;
  await click(cta(2));
  assert.equal(scrolls.at(-1)?.behavior, "auto");
  reduceMotion = false;
  // The dedicated-plan card replaces an untouched pre-selection.
  assert.deepEqual(checked(), ["dedicated_pool"]);
  assert.equal(named("enterprise_cta_click").at(-1)?.[1].cta, "pricing");

  // After a manual edit, a CTA no longer changes the requirements.
  await toggle(box("support"));
  assert.deepEqual(checked(), ["dedicated_pool", "support"]);
  await click(cta(0));
  assert.deepEqual(checked(), ["dedicated_pool", "support"]);
  await click(cta(3));
  assert.deepEqual(checked(), ["dedicated_pool", "support"]);
  assert.equal(named("enterprise_cta_click").at(-1)?.[1].cta, "teams");
  assert.equal(named("enterprise_form_start").length, 1, "start fires once");

  // Submitting an incomplete form: field errors, focus on the first one.
  focused = "";
  await submit();
  assert.equal(submissions.length, 0, "an invalid form is not sent");
  assert.equal(focused, "enterprise-name");
  assert.equal(liveRegion(), "Check the highlighted fields.");
  for (const [field, message] of [
    ["name", "Enter contact name"],
    ["email", "Enter work email"],
    ["company", "Enter company or organization"],
    ["region", "Select a valid option"],
    ["monthlySpend", "Select a valid option"],
    ["message", "Enter models, usage or procurement details"],
    ["consent", "Read and agree to the privacy notice"],
  ] as const) {
    const control = byId(`enterprise-${field}`);
    assert.equal(control.getAttribute("aria-invalid"), "true", field);
    assert.equal(
      control.getAttribute("aria-describedby"),
      `enterprise-${field}-error`,
      field,
    );
    assert.equal(byId(`enterprise-${field}-error`).textContent, message);
  }
  assert.equal(
    byId("enterprise-teamSize").getAttribute("aria-invalid"),
    "false",
  );

  // Complete the fields but not the challenge.
  await fill();
  await type("enterprise-email", "not-an-email");
  await submit();
  assert.equal(focused, "enterprise-email");
  assert.equal(
    byId("enterprise-email-error").textContent,
    "Check the format of work email",
  );
  await type("enterprise-email", "buyer@example.com");
  await type("enterprise-message", "too short");
  await submit();
  assert.equal(
    byId("enterprise-message-error").textContent,
    "Enter at least 10 characters",
  );
  await type(
    "enterprise-message",
    "Three models, a monthly quote and procurement documents.",
  );
  focused = "";
  await submit();
  assert.equal(submissions.length, 0, "no token, no request");
  assert.equal(
    liveRegion(),
    "Security verification is incomplete or expired. Please verify again.",
  );
  assert.equal(container.querySelector("[id$='-error']"), null);

  // A failed send keeps every input and asks for a new challenge.
  await token("token-1");
  answer = { result: "temporarily_unavailable" };
  hold = true;
  await submit();
  assert.equal(submissions.length, 1);
  assert.equal(submitButton()?.disabled, true, "disabled while sending");
  assert.equal(submitButton()?.textContent, "Submitting…");
  await submit();
  await submit();
  assert.equal(submissions.length, 1, "a double submit sends once");
  await act(async () => release?.());
  await tick();
  assert.deepEqual(submissions[0], {
    source: "enterprise",
    name: "  Avery Buyer ",
    email: "buyer@example.com",
    company: "Example Company",
    region: "other",
    monthlySpend: "5000_19999",
    interests: ["dedicated_pool", "support"],
    message: "Three models, a monthly quote and procurement documents.",
    consent: true,
    locale: "en",
    cta: "teams",
    website: "",
    turnstile: "token-1",
  });
  assert.equal(resets, 1, "the challenge is reset after an answer");
  assert.equal(
    liveRegion(),
    "We could not submit your inquiry. Try again or use the contact page. Contact page",
  );
  assert.equal(
    byId<HTMLInputElement>("enterprise-email").value,
    "buyer@example.com",
  );
  assert.equal(
    byId<HTMLInputElement>("enterprise-company").value,
    "Example Company",
  );
  assert.equal(submitButton()?.disabled, false);
  assert.deepEqual(named("enterprise_form_result").at(-1)?.[1], {
    locale: "en",
    cta: "teams",
    source: "enterprise",
    result: "temporarily_unavailable",
    error_category: "unavailable",
  });

  // The old token is gone: a retry needs a new one.
  hold = false;
  await submit();
  assert.equal(submissions.length, 1);

  // The server's own field errors are shown on the field.
  await token("token-2");
  answer = { result: "validation_failed", fields: { email: "invalid_format" } };
  focused = "";
  await submit();
  assert.equal(submissions.length, 2);
  assert.equal(submissions[1].turnstile, "token-2");
  assert.equal(focused, "enterprise-email");
  assert.equal(
    byId("enterprise-email-error").textContent,
    "Check the format of work email",
  );
  assert.equal(liveRegion(), "Check the highlighted fields.");

  for (const [result, message, category] of [
    [
      "verification_failed",
      "Security verification is incomplete or expired. Please verify again.",
      "verification",
    ],
    [
      "rate_limited",
      "Too many submissions. Please try again later.",
      "rate_limit",
    ],
  ] as const) {
    await token(`token-${result}`);
    answer = { result };
    await submit();
    assert.equal(liveRegion(), message);
    assert.equal(
      named("enterprise_form_result").at(-1)?.[1].error_category,
      category,
    );
    assert.equal(
      byId<HTMLInputElement>("enterprise-name").value,
      "  Avery Buyer ",
    );
  }

  // Success clears what was typed.
  await token("token-ok");
  answer = { result: "sent" };
  await submit();
  assert.equal(
    liveRegion(),
    "Your inquiry has been sent. We will contact you using the details provided.",
  );
  for (const id of ["name", "email", "company", "message"])
    assert.equal(byId<HTMLInputElement>(`enterprise-${id}`).value, "", id);
  assert.equal(byId<HTMLInputElement>("enterprise-consent").checked, false);
  assert.deepEqual(checked(), []);
  assert.deepEqual(named("enterprise_form_result").at(-1)?.[1], {
    locale: "en",
    cta: "teams",
    source: "enterprise",
    result: "sent",
  });
  assert.equal(named("enterprise_form_submit").length, 5);

  // Analytics carries the five whitelisted properties and nothing typed.
  const allowed = ["locale", "cta", "source", "result", "error_category"];
  for (const [name, props] of events) {
    assert.ok(name.startsWith("enterprise_"), name);
    for (const [key, value] of Object.entries(props)) {
      assert.ok(allowed.includes(key), `${name}.${key}`);
      assert.ok(!/@|Avery|Example|token/.test(String(value)), `${name}.${key}`);
    }
  }

  // Without a configured challenge the form is closed, the page still renders.
  for (const data of [
    { turnstile_check: false, turnstile_site_key: "site-key" },
    { turnstile_check: true, turnstile_site_key: "" },
    undefined,
  ]) {
    status = { data, isPending: false };
    await mount();
    assert.equal(container.querySelector("form"), null);
    assert.ok(
      container.textContent?.includes(
        "The enterprise inquiry form is not available right now. Use the contact page instead.",
      ),
    );
    assert.equal(container.querySelectorAll("h1").length, 1);
    assert.equal(container.querySelectorAll("details").length, 10);
  }

  // While the status call is in flight the form shows and cannot send.
  status = { data: undefined, isPending: true };
  await mount();
  assert.ok(container.querySelector("form"));
  assert.equal(container.querySelector("[data-widget='turnstile']"), null);
  await fill();
  await toggle(box("other"));
  await submit();
  assert.equal(submissions.length, 0);

  console.log("Enterprise page checks passed");
}
