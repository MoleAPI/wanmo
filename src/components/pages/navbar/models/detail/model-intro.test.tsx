import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { parseHTML } from "linkedom";
import { ModelDescription } from "./header/model-description";
import { ModelHeaderChips } from "./header/model-header-chips";
import { BrandLockup, LogoImage } from "@/components/elements/brand/brand";
import type { ModelMetadata } from "@/openapi";
const en = JSON.parse(readFileSync("public/i18n/en.json", "utf8"));

const render = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );

test("model introduction is absent for blank input and preserves escaped English text", () => {
  for (const text of [undefined, null, "", " \n\t "])
    expect(render(<ModelDescription text={text} />)).toBe("");
  for (const text of [
    "Original <script>alert(1)</script>\nSecond paragraph & text.",
    "x".repeat(600),
    "😀".repeat(600),
  ]) {
    const html = render(<ModelDescription text={text} />);
    const { document } = parseHTML(html);
    expect(document.querySelectorAll("h2")).toHaveLength(1);
    expect(document.querySelector("h2")?.textContent).toBe(
      en.MODEL_PAGE.DESCRIPTION_TITLE,
    );
    expect(
      document.querySelector("section")?.getAttribute("aria-labelledby"),
    ).toBe(document.querySelector("h2")?.id);
    expect(document.querySelector("p")?.textContent).toBe(text);
    expect(document.querySelector("p")?.getAttribute("lang")).toBe("en");
    expect(document.querySelector("p")?.className).not.toContain("line-clamp");
    expect(document.querySelector("button, script")).toBeNull();
  }
  const { document } = parseHTML(
    render(<ModelDescription text={"x".repeat(601)} />),
  );
  expect(document.querySelector("button")?.getAttribute("aria-expanded")).toBe(
    "false",
  );
  expect(document.querySelector("p")?.textContent?.length).toBe(601);
});

test("one capability group merges real flags/tags and requires an endpoint for SDK compatibility", () => {
  const metadata: ModelMetadata = {
    releaseTs: 0,
    supportsTools: true,
    supportsVision: false,
    supportsPdf: true,
  };
  for (const endpoints of [undefined, ["anthropic"], ["openai"]]) {
    const { document } = parseHTML(
      render(
        <ModelHeaderChips
          metadata={metadata}
          tags={["Tools", "Tools", "Vision", "Files", "unknown"]}
          endpoints={endpoints}
        />,
      ),
    );
    const text = document.querySelector("div")!.textContent;
    expect(text.split(en.MODEL_PAGE.CAPABILITY_SCOPE)).toHaveLength(2);
    const chips = [...document.querySelectorAll("span")].filter((el) =>
      el.classList.contains("border"),
    );
    expect(
      chips.filter((el) => el.textContent === en.MODELS.CAPABILITY.TOOLS),
    ).toHaveLength(1);
    expect(
      chips.filter((el) => el.textContent === en.MODELS.CAPABILITY.FILES),
    ).toHaveLength(1);
    expect(text).not.toContain(en.MODELS.CAPABILITY.VISION);
    expect(text.includes(en.MODEL_SEO.CAP_OPENAI_SDK)).toBe(
      endpoints?.includes("openai") ?? false,
    );
    for (const chip of chips) expect(chip.querySelector("svg")).not.toBeNull();
  }
  const source = readFileSync(
    "src/components/pages/navbar/models/detail/model-detail.tsx",
    "utf8",
  );
  expect(source.match(/<ModelHeaderChips\b/g)).toHaveLength(1);
  expect(source).not.toContain("seoCapabilities");
  expect(source).not.toContain("omit=");
  expect(source.match(/aria-hidden="true"\s*>\s*<VendorIcon/g)).toHaveLength(2);
  expect(source.match(/<ModelDescription\b/g)).toHaveLength(1);
  for (const file of readdirSync("public/i18n").filter((f) =>
    f.endsWith(".json"),
  )) {
    const copy = JSON.parse(readFileSync(`public/i18n/${file}`, "utf8"));
    expect(copy.MODEL_PAGE.DESCRIPTION_TITLE.trim()).toBeTruthy();
    expect(copy.MODEL_PAGE.CAPABILITY_SCOPE).toContain("SDK");
  }
});

test("four decorative logo variants stay hidden while a standalone logo retains its name", () => {
  const { document } = parseHTML(
    render(
      <>
        <BrandLockup size={32} />
        <BrandLockup size={32} />
      </>,
    ),
  );
  expect(document.querySelectorAll("img")).toHaveLength(4);
  for (const image of document.querySelectorAll("img")) {
    expect(image.getAttribute("alt")).toBe("");
    expect(image.getAttribute("aria-hidden")).toBe("true");
  }
  const standalone = parseHTML(
    render(<LogoImage alt="Synthetic brand" />),
  ).document;
  expect(
    standalone.querySelector('[role="img"]')?.getAttribute("aria-label"),
  ).toBe("Synthetic brand");
  const footer = readFileSync("src/components/layout/nav/footer.tsx", "utf8");
  expect(footer.match(/mailto:/g)).toHaveLength(1);
  expect(footer).toMatch(
    /<h2[^>]*>\s*<NextLink[\s\S]*?mailto:[\s\S]*?FOOTER.CONTACT_TITLE[\s\S]*?<\/NextLink>\s*<\/h2>/,
  );
  expect(footer).toContain("<p>{env.supportEmail}</p>");
});
