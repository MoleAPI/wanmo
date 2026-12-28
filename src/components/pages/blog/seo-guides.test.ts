import { beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { DOMParser } from "@xmldom/xmldom";
import { GET as sitemap } from "@/app/(discovery)/sitemaps/[name]/route";
import {
  GUIDE_ARTICLES,
  GUIDE_SOURCES,
} from "@/components/pages/blog/guide-articles";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import { BLOG_REGISTRY } from "@/i18n/registry";
import { env } from "@/lib/config/env";
import { getPageMetadata, getSeoTimestamps } from "@/lib/seo/metadata";
import {
  buildArticleSchema,
  buildBreadcrumbListSchema,
  buildFAQPageSchema,
} from "@/lib/seo/structured-data";

// The post registry pulls in server components, which read server env at
// import time: give it a fixture secret, then load it.
type Posts = typeof import("@/components/pages/blog/posts");
let blog: Posts;
beforeAll(async () => {
  process.env.SESSION_SECRET ||= "seo-guides-fixture-".repeat(3);
  // Posts are listed from their date on, judged against the build date.
  process.env.NEXT_PUBLIC_BUILD_DATE ||= "2026-11-29";
  blog = await import("@/components/pages/blog/posts");
});
const getPost: Posts["getPost"] = (slug) => blog.getPost(slug);
const isPostIndexed: Posts["isPostIndexed"] = (post, locale) =>
  blog.isPostIndexed(post, locale);
const faqI18nKey: Posts["faqI18nKey"] = (post) => blog.faqI18nKey(post);
const tldrI18nKey: Posts["tldrI18nKey"] = (post) => blog.tldrI18nKey(post);
const getAllPostsSorted: Posts["getAllPostsSorted"] = () =>
  blog.getAllPostsSorted();
const getGuideRelatedPosts: Posts["getGuideRelatedPosts"] = (slug) =>
  blog.getGuideRelatedPosts(slug);

const DIR = join(import.meta.dir, "../../../../public/i18n");
const LOCALES = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));
type Post = Record<string, string>;
const posts = (locale: string): Record<string, Post> =>
  JSON.parse(readFileSync(join(DIR, `${locale}.json`), "utf8")).BLOG.POSTS;

const GUIDES = [
  ["codex-key-alternatives", "CODEX_KEY_ALTERNATIVES", "codex"],
  ["dsh-api-cost", "DSH_API_COST", "dsh"],
  ["claude-native-gateway", "CLAUDE_NATIVE_GATEWAY", "claude-code"],
] as const;

const origin = env.siteOrigin;
const text = (post: Post) => Object.values(post).join("\n");

// Every key an article renders: fixed leaves plus what its config asks for.
function requiredLeaves(slug: (typeof GUIDES)[number][0]): string[] {
  const entry = BLOG_REGISTRY.find((e) => e.slug === slug)!;
  const config = GUIDE_ARTICLES[slug]!;
  const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  return [
    "TITLE",
    "DESCRIPTION",
    "META_DESCRIPTION",
    "AUTHOR",
    "TLDR",
    "INTRO",
    "CTA",
    ...range(3).flatMap((n) => [`FAQ_${n}_Q`, `FAQ_${n}_A`]),
    ...(config.jumps ?? []).map((_, i) => `JUMP_${i + 1}`),
    ...entry.headings.map((h) => h.i18nLeaf),
    ...Object.values(config.sections).flatMap((blocks) =>
      blocks.flatMap((block) => {
        if (block.kind === "p") return [block.leaf];
        if (block.kind === "list")
          return range(block.items).map((n) => `${block.leaf}_${n}`);
        return [
          ...range(block.cols).map((c) => `${block.leaf}_H${c}`),
          ...range(block.rows).flatMap((r) =>
            range(block.cols).map((c) => `${block.leaf}_R${r}_C${c}`),
          ),
        ];
      }),
    ),
  ];
}

const KNOWN_TAGS = new Set([
  "c",
  "s",
  "models",
  "pricing",
  "register",
  ...Object.keys(GUIDE_SOURCES),
  ...SETUP_GUIDES.map((g) => `g_${g.slug.replaceAll("-", "_")}`),
]);
const tags = (message: string) =>
  [...message.matchAll(/<\/?(\w+)>/g)].map((m) => m[1]);

// Our own posts only. An upstream sync that brings its posts back fails here;
// add a slug by hand when we publish a post we wrote.
const OWN_POSTS: string[] = [
  "codex-key-alternatives",
  "dsh-api-cost",
  "claude-native-gateway",
];

describe("own posts only", () => {
  test("the registry holds no post outside the allowlist", () => {
    expect(BLOG_REGISTRY.map((e) => e.slug as string).sort()).toEqual(
      [...OWN_POSTS].sort(),
    );
  });

  test("no locale carries copy for another post", () => {
    const keys = OWN_POSTS.map((s) => s.toUpperCase().replaceAll("-", "_"));
    for (const locale of LOCALES)
      expect([locale, Object.keys(posts(locale)).sort()]).toEqual([
        locale,
        [...keys].sort(),
      ]);
  });
});

describe("first three SEO guides", () => {
  test("are published, bilingual TechArticle posts with a TL;DR and FAQ", () => {
    const visible = new Set(getAllPostsSorted().map((p) => p.slug));
    for (const [slug, key, guide] of GUIDES) {
      const post = getPost(slug);
      expect(post).toBeDefined();
      expect(visible.has(slug)).toBe(true);
      expect(post?.i18nKey).toBe(`BLOG.POSTS.${key}`);
      expect(post?.locales).toEqual(["en", "zh-CN"]);
      expect(post?.schema).toBe("TechArticle");
      expect(post?.date).toBe("2026-11-29");
      expect(faqI18nKey(post!)).toBe(post!.i18nKey);
      expect(tldrI18nKey(post!)).toBe(post!.i18nKey);
      // The article hands over to the integration page that owns "how to".
      expect(GUIDE_ARTICLES[slug]?.guide).toBe(guide);
      expect(getGuideRelatedPosts(guide).map((p) => p.slug)).toContain(slug);
      expect(getSeoTimestamps(`blog/${slug}`)?.published).toBe("2026-11-29");
    }
  });

  test("only en and zh-CN are indexed; the other locales are noindex copies", () => {
    for (const [slug] of GUIDES) {
      const post = getPost(slug)!;
      expect(
        LOCALES.filter((l) => isPostIndexed(post, l as never)).sort(),
      ).toEqual(["en", "zh-CN"]);
    }
  });

  test("canonical is self-referencing and hreflang lists only real translations", () => {
    for (const [slug] of GUIDES) {
      const post = getPost(slug)!;
      const href = { pathname: "/blog/[slug]", params: { slug } } as const;
      for (const locale of ["en", "zh-CN"] as const) {
        const meta = getPageMetadata({
          locale,
          href,
          title: "t",
          description: "d",
          keywords: "k",
          locales: post.locales,
          robots: isPostIndexed(post, locale),
        });
        expect(meta.alternates?.canonical).toBe(`/${locale}/blog/${slug}`);
        expect(meta.alternates?.languages).toEqual({
          en: `/en/blog/${slug}`,
          "zh-CN": `/zh-CN/blog/${slug}`,
          "x-default": `/en/blog/${slug}`,
        });
        expect(meta.robots).toMatchObject({ index: true, follow: true });
      }
      const german = getPageMetadata({
        locale: "de",
        href,
        title: "t",
        description: "d",
        keywords: "k",
        locales: post.locales,
        robots: isPostIndexed(post, "de"),
      });
      expect(german.robots).toMatchObject({ index: false, follow: true });
      expect(Object.keys(german.alternates?.languages ?? {})).toEqual([
        "en",
        "zh-CN",
        "x-default",
      ]);
    }
  });

  test("the blog sitemap lists each guide in en and zh-CN only", async () => {
    const response = await sitemap(new Request(origin), {
      params: Promise.resolve({ name: "blog.xml" }),
    });
    const xmlNs = "http://www.sitemaps.org/schemas/sitemap/0.9";
    const xhtmlNs = "http://www.w3.org/1999/xhtml";
    const doc = new DOMParser().parseFromString(
      await response.text(),
      "application/xml",
    );
    const urls = Array.from(doc.getElementsByTagNameNS(xmlNs, "url"));
    const loc = (url: (typeof urls)[number]) =>
      url.getElementsByTagNameNS(xmlNs, "loc")[0].textContent;
    for (const [slug] of GUIDES) {
      const own = urls.filter((url) => loc(url)?.endsWith(`/blog/${slug}`));
      expect(own.map(loc)).toEqual([
        `${origin}/en/blog/${slug}`,
        `${origin}/zh-CN/blog/${slug}`,
      ]);
      for (const url of own) {
        const links = Array.from(url.getElementsByTagNameNS(xhtmlNs, "link"));
        expect(links.map((l) => l.getAttribute("hreflang"))).toEqual([
          "en",
          "zh-CN",
          "x-default",
        ]);
        expect(links.map((l) => l.getAttribute("href"))).toContain(loc(url));
        expect(
          url.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
        ).toStartWith("2026-11-29");
      }
    }
  });

  test("JSON-LD: TechArticle, BreadcrumbList and a FAQPage equal to the visible FAQ", () => {
    for (const locale of ["en", "zh-CN"] as const) {
      const copy = posts(locale);
      for (const [slug, key] of GUIDES) {
        const post = copy[key];
        const url = `/${locale}/blog/${slug}`;
        const article = buildArticleSchema({
          kind: getPost(slug)!.schema,
          locale,
          headline: post.TITLE,
          description: post.DESCRIPTION,
          url,
          datePublished: "2026-11-29",
          dateModified: "2026-11-29",
          author: "Wanmo team",
        });
        expect(article["@type"]).toBe("TechArticle");
        expect(article.inLanguage).toBe(locale);
        expect(article.mainEntityOfPage).toBe(`${origin}${url}`);
        expect(article.headline).toBe(post.TITLE);
        expect(article.dateModified).toStartWith("2026-11-29");

        const crumbs = buildBreadcrumbListSchema([
          { name: "Home", url: `/${locale}` },
          { name: "Blog", url: `/${locale}/blog` },
          { name: post.TITLE, url },
        ]);
        expect(crumbs["@type"]).toBe("BreadcrumbList");
        expect(crumbs.itemListElement).toHaveLength(3);

        // The page renders FAQ_1..3 from these same keys, so the markup and
        // the visible questions cannot drift apart.
        const entries = [1, 2, 3].map((n) => ({
          question: post[`FAQ_${n}_Q`],
          answer: post[`FAQ_${n}_A`],
        }));
        const faq = buildFAQPageSchema(entries);
        expect(faq["@type"]).toBe("FAQPage");
        expect(JSON.stringify(faq.mainEntity)).toContain(
          JSON.stringify(entries[0].question).slice(1, -1),
        );
        for (const entry of entries) {
          expect(entry.question.length).toBeGreaterThan(5);
          expect(entry.answer).not.toMatch(/[<>]/);
        }
      }
    }
  });
});

describe("honest conversion", () => {
  const en = posts("en");
  const zh = posts("zh-CN");

  test("the DSH guide opens with the free exits and discloses 0 :free models", () => {
    for (const leaf of ["INTRO", "TLDR"]) {
      expect(en.DSH_API_COST[leaf]).toMatch(/has 0 (<c>)?:free(<\/c>)? models/);
      expect(en.DSH_API_COST[leaf]).toContain("$5");
      expect(en.DSH_API_COST[leaf]).toContain("never expires");
      expect(zh.DSH_API_COST[leaf]).toMatch(/有 0 个 (<c>)?:free(<\/c>)? 模型/);
      expect(zh.DSH_API_COST[leaf]).toContain("5 美元");
      expect(zh.DSH_API_COST[leaf]).toContain("永不过期");
      // Free routes are named before the paid one.
      expect(en.DSH_API_COST[leaf].indexOf("free tier")).toBeLessThan(
        en.DSH_API_COST[leaf].indexOf("$5"),
      );
      expect(zh.DSH_API_COST[leaf].indexOf("官方免费层")).toBeLessThan(
        zh.DSH_API_COST[leaf].indexOf("5 美元"),
      );
    }
    // An official exit that needs no signup, and nothing claimed as tested.
    expect(en.DSH_API_COST.T_FREE_R1_C2).toContain("<x_gemini_pricing>");
    expect(en.DSH_API_COST.P_FREE).toContain(
      "None of these three routes needs",
    );
    expect(en.DSH_API_COST.T_FREE_R1_C4).toBe("Not tested");
    expect(GUIDE_ARTICLES["dsh-api-cost"]?.jumps).toEqual([
      "free",
      "verify",
      "paid",
    ]);
    // 2026 edition: no 2027 in a title or description.
    for (const copy of [en, zh])
      for (const leaf of ["TITLE", "DESCRIPTION", "META_DESCRIPTION"])
        expect(copy.DSH_API_COST[leaf]).not.toContain("2027");
  });

  test("the Codex guide compares three routes and promises no ban immunity", () => {
    expect(en.CODEX_KEY_ALTERNATIVES.T_CHOOSE_R1_C1).toBe("ChatGPT sign-in");
    expect(en.CODEX_KEY_ALTERNATIVES.T_CHOOSE_R2_C1).toBe("Official API key");
    expect(en.CODEX_KEY_ALTERNATIVES.T_CHOOSE_R3_C1).toContain(
      "Custom provider",
    );
    expect(text(en.CODEX_KEY_ALTERNATIVES)).toContain(
      "official appeal process",
    );
    expect(text(zh.CODEX_KEY_ALTERNATIVES)).toContain("官方申诉流程");
    expect(text(en.CODEX_KEY_ALTERNATIVES)).not.toMatch(
      /never (be |get )?banned|ban[- ]proof|unbannable|anti[- ]ban|100% safe/i,
    );
    expect(text(zh.CODEX_KEY_ALTERNATIVES)).not.toMatch(
      /永不封号|防封|免封|不会被封|零封号/,
    );
    expect(en.CODEX_KEY_ALTERNATIVES.TLDR).toContain(
      "No provider can promise that an account will never be restricted",
    );
  });

  test("the Claude Code guide names three repeatable checks and no verdict", () => {
    expect(
      [1, 2, 3].map((r) => en.CLAUDE_NATIVE_GATEWAY[`T_WHAT_R${r}_C1`]),
    ).toEqual(["Plain reply", "Stream end", "Tool call round trip"]);
    expect(
      [1, 2, 3].map((r) => zh.CLAUDE_NATIVE_GATEWAY[`T_WHAT_R${r}_C1`]),
    ).toEqual(["普通回复", "流式结束", "工具调用往返"]);
    // The results table is a template: no cell claims a pass.
    for (const copy of [en, zh])
      for (const row of [1, 2])
        for (const col of [3, 4, 5, 6, 7])
          expect(copy.CLAUDE_NATIVE_GATEWAY[`T_READ_R${row}_C${col}`]).toBe(
            copy === en ? "Yours to fill in" : "待你填写",
          );
    expect(en.CLAUDE_NATIVE_GATEWAY.INTRO).toContain(
      "publishes no test verdict for any gateway",
    );
    expect(en.CLAUDE_NATIVE_GATEWAY.CTA).toContain("<g_claude_code>");
    expect(en.CLAUDE_NATIVE_GATEWAY.CTA).toContain("<models>");
  });

  test("no guide contains a key or an unresolved template placeholder", () => {
    for (const copy of [en, zh])
      for (const [, key] of GUIDES) {
        expect(text(copy[key])).not.toMatch(/sk-[A-Za-z0-9_-]{12,}/);
        expect(text(copy[key])).not.toMatch(/\[[^\]]*\]|TODO|TBD/);
      }
  });
});

describe("guide copy in 18 locales", () => {
  const values = { appName: "App", apiUrl: "https://h" };
  const en = posts("en");
  for (const locale of LOCALES) {
    test(`${locale}: every rendered key exists with valid ICU and known tags`, () => {
      const copy = posts(locale);
      for (const [slug, key] of GUIDES) {
        const leaves = requiredLeaves(slug);
        // No orphan keys either: the dictionary and the article agree.
        expect([key, Object.keys(copy[key]).sort()]).toEqual([
          key,
          [...new Set(leaves)].sort(),
        ]);
        for (const leaf of leaves) {
          const message = copy[key][leaf];
          expect([leaf, typeof message]).toEqual([leaf, "string"]);
          for (const tag of tags(message))
            expect([leaf, tag, KNOWN_TAGS.has(tag)]).toEqual([leaf, tag, true]);
          expect([leaf, tags(message).sort()]).toEqual([
            leaf,
            tags(en[key][leaf]).sort(),
          ]);
          expect(() =>
            new IntlMessageFormat(message, locale).format({
              ...values,
              ...Object.fromEntries(
                [...KNOWN_TAGS].map((tag) => [
                  tag,
                  (c: string[]) => c.join(""),
                ]),
              ),
            }),
          ).not.toThrow();
        }
      }
    });
  }
});
