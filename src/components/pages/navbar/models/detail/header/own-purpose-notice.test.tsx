import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import zh from "../../../../../../../public/i18n/zh-CN.json";
import {
  answerOnlyProviders,
  OwnPurposeNotice,
  OwnPurposeNoticeView,
} from "./own-purpose-notice";

const html = (node: ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );

const T = zh.MODEL_PAGE;
const policy = (prompts: string) => ({
  prompts,
  transfer: "none",
  onward_unvetted: false,
  unsafe_third_country: false,
});

describe("model detail own-purpose notice (critic v2 P1-3)", () => {
  test("renders as one closed bar by default: label and toggle only", () => {
    const out = html(
      <OwnPurposeNotice
        model="gpt-image-2"
        groupProviders={{ a: policy("none"), b: policy("train") }}
      />,
    );
    expect(out).toContain(T.OWN_PURPOSE_TITLE);
    expect(out).toContain(T.OWN_PURPOSE_EXPAND);
    expect(out).toContain('aria-expanded="false"');
    // The paragraph, the objection line and the links are not in the DOM.
    expect(out).not.toContain(T.OWN_PURPOSE_BODY);
    expect(out).not.toContain("/privacy");
    expect(out).not.toContain("/consents");
    expect(out).not.toContain(T.OWN_PURPOSE_COLLAPSE);
  });

  test("open shows the full text, the objection outcome and both links", () => {
    const out = html(
      <OwnPurposeNoticeView
        model="gpt-image-2"
        answerOnly={1}
        open
        onToggle={() => {}}
      />,
    );
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain(T.OWN_PURPOSE_COLLAPSE);
    expect(out).toContain(T.OWN_PURPOSE_BODY);
    expect(out).toContain("/zh-CN/privacy");
    expect(out).toContain("/zh-CN/consents?model=gpt-image-2");
    const controls = out.match(/aria-controls="([^"]+)"/)?.[1];
    expect(controls).toBeTruthy();
    expect(out).toContain(`id="${controls}"`);
  });

  test("with no answer-only provider, objecting blocks the model", () => {
    const out = html(
      <OwnPurposeNoticeView
        model="m"
        answerOnly={0}
        open
        onToggle={() => {}}
      />,
    );
    expect(out).toContain(T.OWN_PURPOSE_OBJECT_BLOCKED);
  });

  test("counts only providers that use inputs just to answer", () => {
    expect(
      answerOnlyProviders({
        a: policy("none"),
        b: policy("train"),
        c: policy("none"),
      }),
    ).toBe(2);
    expect(answerOnlyProviders({})).toBe(0);
  });

  test("the toggle flips local state, starting closed", () => {
    const src = readFileSync(
      join(import.meta.dir, "own-purpose-notice.tsx"),
      "utf8",
    );
    expect(src).toContain("useState(false)");
    expect(src).toContain("onToggle={() => setOpen((v) => !v)}");
    // No always-open <details> or banner left behind.
    expect(src).not.toContain("<details");
  });
});
