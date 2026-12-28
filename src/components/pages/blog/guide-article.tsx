import {
  GUIDE_SOURCES,
  type GuideArticleConfig,
} from "@/components/pages/blog/guide-articles";
import { SetupPromptCopy } from "@/components/pages/docs/setup-prompt-copy";
import { setupPromptValues } from "@/components/pages/docs/setup-prompt";
import {
  getSetupGuide,
  SETUP_GUIDES,
} from "@/components/pages/docs/setup-guides";
import { Link } from "@/i18n/navigation";
import { BLOG_REGISTRY, type BlogSlug } from "@/i18n/registry";
import { APP_VALUES } from "@/lib/config/constants";
import type { TranslationKey } from "@/lib/types";
import { serverLocale } from "@/lib/utils/server";
import { getTranslations } from "next-intl/server";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import { Fragment, type ReactNode } from "react";

type Chunks = Record<string, (chunks: ReactNode) => ReactNode>;

const SOURCE_CHUNKS: Chunks = Object.fromEntries(
  Object.entries(GUIDE_SOURCES).map(([tag, href]) => [
    tag,
    (chunks: ReactNode) => (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {chunks}
      </a>
    ),
  ]),
);

// One tag per setup guide, <g_claude_code>, so an article deep-links the
// integration page that owns the "how to configure" intent.
const GUIDE_CHUNKS: Chunks = Object.fromEntries(
  SETUP_GUIDES.map((guide) => [
    `g_${guide.slug.replaceAll("-", "_")}`,
    (chunks: ReactNode) => <Link href={guide.href}>{chunks}</Link>,
  ]),
);

const CHUNKS: Chunks = {
  c: (chunks) => <code>{chunks}</code>,
  s: (chunks) => <strong>{chunks}</strong>,
  register: (chunks) => <Link href="/register">{chunks}</Link>,
  models: (chunks) => <Link href="/models">{chunks}</Link>,
  pricing: (chunks) => <Link href="/pricing">{chunks}</Link>,
  ...GUIDE_CHUNKS,
  ...SOURCE_CHUNKS,
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export async function GuideArticle(props: {
  slug: BlogSlug;
  config: GuideArticleConfig;
}) {
  const entry = BLOG_REGISTRY.find((e) => e.slug === props.slug);
  if (!entry) return null;
  const t = await getTranslations();
  const locale = await serverLocale();
  const siteOrigin = await getRequestSiteOrigin();
  const key = (leaf: string) => `${entry.i18nKey}.${leaf}` as TranslationKey;
  const rich = (leaf: string) =>
    t.rich(key(leaf), { ...APP_VALUES, ...CHUNKS });

  const guide = getSetupGuide(props.config.guide);
  const jumps = props.config.jumps ?? [];

  return (
    <>
      <p>{rich("INTRO")}</p>

      {jumps.length > 0 ? (
        <ul>
          {jumps.map((id, index) => (
            <li key={id}>
              <a href={`#${id}`}>{t(key(`JUMP_${index + 1}`))}</a>
            </li>
          ))}
        </ul>
      ) : null}

      {entry.headings.map((heading) => (
        <Fragment key={heading.id}>
          <h2 id={heading.id}>{t(key(heading.i18nLeaf))}</h2>
          {(props.config.sections[heading.id] ?? []).map((block) => {
            if (block.kind === "p")
              return <p key={block.leaf}>{rich(block.leaf)}</p>;
            if (block.kind === "list")
              return (
                <ol key={block.leaf} className="my-4 list-decimal pl-6">
                  {range(block.items).map((n) => (
                    <li key={n}>{rich(`${block.leaf}_${n}`)}</li>
                  ))}
                </ol>
              );
            return (
              <div key={block.leaf} className="my-6 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-border border-b">
                      {range(block.cols).map((col) => (
                        <th
                          key={col}
                          scope="col"
                          className="px-3 py-2 text-left font-semibold"
                        >
                          {t(key(`${block.leaf}_H${col}`))}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {range(block.rows).map((row) => (
                      <tr key={row} className="align-top">
                        {range(block.cols).map((col) => {
                          const cell = rich(`${block.leaf}_R${row}_C${col}`);
                          return col === 1 ? (
                            <th
                              key={col}
                              scope="row"
                              className="px-3 py-2 text-left font-medium"
                            >
                              {cell}
                            </th>
                          ) : (
                            <td key={col} className="px-3 py-2">
                              {cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </Fragment>
      ))}

      <p>{rich("CTA")}</p>

      {guide ? (
        <div className="not-prose my-8">
          <SetupPromptCopy
            prompt={t(
              "DOCS.SETUP_GUIDE.AI_PROMPT",
              setupPromptValues(
                guide,
                locale,
                t(guide.badgeKey, APP_VALUES),
                siteOrigin,
              ),
            )}
          />
        </div>
      ) : null}
    </>
  );
}
