import { expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { readdirSync, readFileSync } from "node:fs";
import { CHAT_DOCS } from "./chat/chat-docs";
import { PLATFORM_DOCS } from "./platform/platform-docs";

const pages = [
  {
    group: "chat",
    slug: "getting-started",
    prefix: "DOCS_CHAT.GETTING_STARTED",
    changed:
      "H_WORKSPACE P_WORKSPACE H_AGENT P_AGENT H_TEXT_STUDIO P_TEXT_STUDIO H_FIRST_USE P_FIRST_USE",
  },
  {
    group: "chat",
    slug: "images",
    prefix: "DOCS_CHAT.IMAGES",
    changed:
      "TITLE SUBTITLE H_WORKSPACE P_WORKSPACE H_REFS P_REFERENCES H_SIZE P_SIZE H_OPTIMIZE P_OPTIMIZE H_RESULTS P_RESULTS P_COST",
  },
  {
    group: "platform",
    slug: "account-and-billing",
    prefix: "DOCS_PLATFORM.ACCOUNT_AND_BILLING",
    changed:
      "P_TOPUP_1 P_TOPUP_2 H_PARTNER_PAYMENTS P_PARTNER_PAYMENTS P_PARTNER_INVOICE",
  },
  {
    group: "platform",
    slug: "models-and-pricing",
    prefix: "DOCS_PLATFORM.MODELS_AND_PRICING",
    changed: "H_PLANS P_PLANS P_PRICING_1",
  },
] as const;

test("updated documentation has matching sections and table of contents", () => {
  for (const page of pages) {
    const content = readFileSync(
      `src/components/pages/docs/${page.group}/content/${page.slug}-content.tsx`,
      "utf8",
    );
    const sections = [
      ...content.matchAll(/<DocSection id="([^"]+)" title=\{k\("([^"]+)"\)\}/g),
    ].map((match) => [match[1], match[2]]);
    const doc = [...CHAT_DOCS, ...PLATFORM_DOCS].find(
      (doc) => doc.slug === page.slug,
    )!;
    expect(sections).toEqual(
      doc.headings.map((heading) => [heading.id, heading.i18nLeaf]),
    );
  }
});

test("all updated documentation keys are translated in 18 locales with valid ICU", () => {
  const files = readdirSync("public/i18n").filter((file) =>
    file.endsWith(".json"),
  );
  const en = JSON.parse(readFileSync("public/i18n/en.json", "utf8"));
  expect(files).toHaveLength(18);
  for (const file of files) {
    const locale = file.replace(".json", "");
    const messages = JSON.parse(readFileSync(`public/i18n/${file}`, "utf8"));
    for (const page of pages) {
      const [ns, name] = page.prefix.split(".");
      const section = messages[ns][name];
      expect(Object.keys(section).sort()).toEqual(
        Object.keys(en[ns][name]).sort(),
      );
      const content = readFileSync(
        `src/components/pages/docs/${page.group}/content/${page.slug}-content.tsx`,
        "utf8",
      );
      const rendered = [...content.matchAll(/k(?:Link)?\("([^"]+)"/g)].map(
        (match) => match[1],
      );
      for (const key of new Set([...rendered, ...page.changed.split(" ")])) {
        expect(typeof section[key]).toBe("string");
        expect(section[key].length).toBeGreaterThan(0);
        expect(() => new IntlMessageFormat(section[key], locale)).not.toThrow();
        if (locale !== "en" && page.changed.split(" ").includes(key))
          expect(section[key]).not.toBe(en[ns][name][key]);
      }
      if (page.slug === "account-and-billing") {
        for (const amount of ["$1,000", "$10,000", "3%", "5%"]) {
          expect(section.P_TOPUP_2).toContain(
            amount === "3%" && locale === "tr"
              ? "%3"
              : amount === "5%" && locale === "tr"
                ? "%5"
                : amount,
          );
        }
        expect(section.P_PARTNER_INVOICE).toContain("$1,000");
      }
    }
  }
});
