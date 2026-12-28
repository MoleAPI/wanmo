import { GuideArticle } from "@/components/pages/blog/guide-article";
import { GUIDE_ARTICLES } from "@/components/pages/blog/guide-articles";
import { BLOG_REGISTRY, type BlogSlug } from "@/i18n/registry";
import { APP_VALUES } from "@/lib/config/constants";
import type { BlogEntry, BlogPost, FaqI18nKey, TldrI18nKey } from "@/lib/types";
import type { useTranslations } from "next-intl";
import { createElement, type ComponentType } from "react";
import type { Locale } from "next-intl";

function guideComponent(slug: BlogSlug): ComponentType {
  return function GuidePost() {
    return createElement(GuideArticle, { slug, config: GUIDE_ARTICLES[slug] });
  };
}

const POSTS: BlogPost<BlogSlug>[] = BLOG_REGISTRY.map((entry) => ({
  slug: entry.slug,
  date: entry.date,
  tags: [...entry.tags],
  Component: guideComponent(entry.slug),
  i18nKey: entry.i18nKey,
  category: entry.category,
  wordCount: entry.wordCount,
  headings: entry.headings,
  heroImage: (entry as BlogEntry).heroImage,
  locales: "locales" in entry ? entry.locales : undefined,
  schema: "schema" in entry ? entry.schema : undefined,
}));

/** True where the post has a real translation (or is translated everywhere). */
export function isPostIndexed(post: BlogPost, locale: Locale): boolean {
  return !post.locales || post.locales.some((l) => l === locale);
}

export function getAllPostsSorted(): BlogPost<BlogSlug>[] {
  // Build date, not the clock: the clock publishes a scheduled post mid-session.
  const today = process.env.NEXT_PUBLIC_BUILD_DATE ?? "";
  return [...POSTS]
    .filter((p) => p.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
}

const GEO_SLUGS = [
  "codex-key-alternatives",
  "dsh-api-cost",
  "claude-native-gateway",
] as const;
const GEO_POSTS: ReadonlySet<string> = new Set(GEO_SLUGS);

export function faqI18nKey(post: BlogPost): FaqI18nKey | null {
  if (!GEO_POSTS.has(post.slug)) return null;
  return post.i18nKey as FaqI18nKey;
}

export function tldrI18nKey(post: BlogPost): TldrI18nKey | null {
  if (!GEO_POSTS.has(post.slug)) return null;
  return post.i18nKey as TldrI18nKey;
}

export function getPost(slug: string): BlogPost<BlogSlug> | undefined {
  return POSTS.find((p) => p.slug === slug);
}

export function getAdjacentPosts(slug: string): {
  prev: BlogPost<BlogSlug> | null;
  next: BlogPost<BlogSlug> | null;
} {
  const sorted = getAllPostsSorted();
  const index = sorted.findIndex((p) => p.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    next: index > 0 ? sorted[index - 1] : null,
    prev: index < sorted.length - 1 ? sorted[index + 1] : null,
  };
}

const GUIDE_RELATED_POSTS: Partial<Record<string, BlogSlug[]>> = {
  codex: ["codex-key-alternatives"],
  "claude-code": ["claude-native-gateway"],
  dsh: ["dsh-api-cost"],
  "dsh-desktop": ["dsh-api-cost"],
};

function published(slugs: BlogSlug[] | undefined): BlogPost<BlogSlug>[] {
  const visible = new Set(getAllPostsSorted().map((p) => p.slug));
  return (slugs ?? [])
    .filter((s) => visible.has(s))
    .map((s) => getPost(s))
    .filter((p): p is BlogPost<BlogSlug> => p !== undefined);
}

export function getGuideRelatedPosts(guideSlug: string): BlogPost<BlogSlug>[] {
  return published(GUIDE_RELATED_POSTS[guideSlug]);
}

export function getRelatedPosts(slug: string, limit = 3): BlogPost<BlogSlug>[] {
  const current = getPost(slug);
  if (!current) return [];
  const others = POSTS.filter((p) => p.slug !== slug);

  const sameCategory = others.filter((p) => p.category === current.category);
  const byTag = others.filter(
    (p) =>
      p.category !== current.category &&
      p.tags.some((t) => current.tags.includes(t)),
  );

  return [...sameCategory, ...byTag]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export function translated(
  t: ReturnType<typeof useTranslations<never>>,
  post: BlogPost,
) {
  const description = t(`${post.i18nKey}.DESCRIPTION`, APP_VALUES);
  return {
    title: t(`${post.i18nKey}.TITLE`, APP_VALUES),
    description,
    // The on-page summary can run long; the search snippet gets a short one.
    metaDescription: t.has(`${post.i18nKey}.META_DESCRIPTION`)
      ? t(`${post.i18nKey}.META_DESCRIPTION`, APP_VALUES)
      : description,
    author: t(`${post.i18nKey}.AUTHOR`, APP_VALUES),
  };
}
