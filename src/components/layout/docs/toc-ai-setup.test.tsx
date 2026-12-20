import { describe, expect, test } from "bun:test";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../public/i18n/en.json";
import zh from "../../../../public/i18n/zh-CN.json";
import {
  copyPromptText,
  SetupPromptCopy,
  settleCopy,
} from "@/components/pages/docs/setup-prompt-copy";
import { TOCLayout } from "./toc";
import { createTOC } from "./toc-utils";

/*
 * Wave-4 §1.3: the sticky "Copy for AI Setup" card under the table of
 * contents. The prompt is a finished string from the server page (built with
 * the request origin), so these renders pass one in and check that it comes
 * out untouched, in the same markup twice (#418).
 */

const PROMPT =
  "Help me configure Codex CLI to use Wanmo. Machine-readable setup rules: https://staging.example.com/llms.txt.";

const toc = createTOC(
  [
    { title: "Quick config", url: "#quick-config", depth: 2 },
    { title: "Steps", url: "#steps", depth: 2 },
  ],
  "On this page",
);

function render(page: ReactNode, locale: "en" | "zh-CN" = "en") {
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "zh-CN" ? zh : en}
      timeZone="UTC"
    >
      {page}
    </NextIntlClientProvider>,
  );
}

function tocCard(html: string): string {
  const start = html.indexOf('data-ai-setup="toc"');
  if (start === -1) return "";
  return html.slice(
    html.lastIndexOf("<section", start),
    html.indexOf("</section>", start),
  );
}

describe("TOCLayout AI setup card", () => {
  const withPrompt = render(
    <TOCLayout toc={toc} aiPrompt={PROMPT}>
      <p>body</p>
    </TOCLayout>,
  );

  test("renders inside the sticky column, below the table of contents", () => {
    const aside = withPrompt.slice(
      withPrompt.indexOf("<aside"),
      withPrompt.indexOf("</aside>"),
    );
    expect(aside).toContain("sticky top-16");
    expect(aside).toContain('data-ai-setup="toc"');
    expect(aside.indexOf("</nav>")).toBeGreaterThan(-1);
    expect(aside.indexOf('data-ai-setup="toc"')).toBeGreaterThan(
      aside.indexOf("</nav>"),
    );
  });

  test("is omitted on a page without a controlled prompt", () => {
    const plain = render(
      <TOCLayout toc={toc}>
        <p>body</p>
      </TOCLayout>,
    );
    expect(plain).toContain("<aside");
    expect(plain).not.toContain("data-ai-setup");
    expect(
      render(
        <TOCLayout toc={toc} aiPrompt="">
          <p>body</p>
        </TOCLayout>,
      ),
    ).not.toContain("data-ai-setup");
  });

  test("carries the server-built prompt verbatim, host included", () => {
    const card = tocCard(withPrompt);
    expect(card).toContain("https://staging.example.com/llms.txt");
    expect(card).not.toContain("https://wanmo.ai/");
    expect(card).toContain("<details");
    // Closed until a copy is refused.
    expect(card).not.toMatch(/<details[^>]*\sopen/);
  });

  test("labelled setup area, preview and live copy label, in en and zh-CN", () => {
    const card = tocCard(withPrompt);
    expect(card).toContain("Copy for AI Setup");
    expect(card).toContain("Preview the prompt");
    expect(card).toContain("Copy for your AI");
    expect(card).toMatch(/<button type="button"[^>]*>/);
    expect(card).toMatch(/<span aria-live="polite">[^<]+<\/span>/);

    const zhCard = tocCard(
      render(
        <TOCLayout toc={toc} aiPrompt={PROMPT}>
          <p>body</p>
        </TOCLayout>,
        "zh-CN",
      ),
    );
    expect(zhCard).toContain("复制让 AI 配置");
    expect(zhCard).toContain("<summary");
  });

  test("blue by day, phosphor green at night, within the design charter", () => {
    const card = tocCard(withPrompt);
    expect(card).toContain("border-[#005efa]/45");
    expect(card).toContain("bg-[#005efa]/[0.06]");
    expect(card).toContain("dark:border-[#00ff88]/45");
    expect(card).toContain("dark:bg-[#00ff88]/[0.08]");
    expect(card).toContain("bg-[#005efa]");
    expect(card).toContain("dark:bg-[#00ff88]");
    expect(card).toContain("dark:text-[#02140a]");
    expect(card).not.toMatch(/text-\[[0-9.]+(px|rem)\]/);
    expect(card).not.toMatch(/(^|[ "])uppercase([ "]|$)/);
    expect(card).not.toMatch(/tracking-\[/);
    expect(card).not.toMatch(/matrix-(hud-card|term-bar|kicker|badge|pulse)/);
  });

  test("two renders of the same props are identical (no #418)", () => {
    const again = render(
      <TOCLayout toc={toc} aiPrompt={PROMPT}>
        <p>body</p>
      </TOCLayout>,
    );
    expect(again).toBe(withPrompt);
  });
});

describe("in-page card (the one a phone reaches)", () => {
  const html = render(<SetupPromptCopy prompt={PROMPT} />);

  test("is never hidden by a breakpoint and wears the same highlight", () => {
    expect(html).toContain('data-ai-setup="inline"');
    const rootClass = /^<div class="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(rootClass.split(" ")).not.toContain("hidden");
    expect(rootClass).not.toMatch(/(sm|md|lg|xl):hidden/);
    expect(html).toContain("border-[#005efa]/45");
    expect(html).toContain("dark:border-[#00ff88]/45");
    expect(html).toContain("Copy for AI Setup");
    expect(html).toContain("https://staging.example.com/llms.txt");
    expect(html).toMatch(/<span aria-live="polite">[^<]+<\/span>/);
  });
});

describe("copy behaviour", () => {
  test("writes the exact prompt and reports success", async () => {
    const written: string[] = [];
    const ok = await copyPromptText(PROMPT, {
      writeText: async (text) => {
        written.push(text);
      },
    });
    expect(ok).toBe(true);
    expect(written).toEqual([PROMPT]);
  });

  test("a refused or missing clipboard reports failure, never throws", async () => {
    expect(
      await copyPromptText(PROMPT, {
        writeText: () => Promise.reject(new Error("NotAllowedError")),
      }),
    ).toBe(false);
    expect(
      await copyPromptText(PROMPT, {
        writeText: () => {
          throw new Error("sync refusal");
        },
      }),
    ).toBe(false);
    expect(await copyPromptText(PROMPT, undefined)).toBe(false);
  });

  test("success flips the label, failure opens the preview instead", () => {
    const preview = { open: false };
    let copied = 0;
    settleCopy(true, preview, () => copied++);
    expect(copied).toBe(1);
    expect(preview.open).toBe(false);

    settleCopy(false, preview, () => copied++);
    expect(copied).toBe(1);
    expect(preview.open).toBe(true);

    // No preview mounted: nothing to open, nothing thrown.
    settleCopy(false, null, () => copied++);
    expect(copied).toBe(1);
  });
});
