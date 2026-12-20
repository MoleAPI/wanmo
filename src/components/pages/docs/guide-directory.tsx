"use client";

import { TOCLayout } from "@/components/layout/docs/toc";
import { createTOC } from "@/components/layout/docs/toc-utils";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

type Group = {
  id: string;
  title: string;
  description: string;
  guides: { slug: string; name: string; link: ReactNode }[];
};

export function GuideDirectory({
  tocTitle,
  searchLabel,
  fallbackTitle,
  startTitle,
  groups,
  heading,
  children,
}: {
  tocTitle: string;
  searchLabel: string;
  fallbackTitle: string;
  startTitle: string;
  groups: Group[];
  heading: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = groups
    .map((group) => ({
      ...group,
      guides: group.guides.filter(
        (guide) =>
          guide.name.toLowerCase().includes(term) || guide.slug.includes(term),
      ),
    }))
    .filter((group) => group.guides.length > 0);

  const toc = createTOC(
    [
      { title: searchLabel, url: "#popular-paths", depth: 2 },
      ...matches.map((group) => ({
        title: group.title,
        url: `#category-${group.id}`,
        depth: 2,
      })),
      { title: fallbackTitle, url: "#fallback", depth: 2 },
      { title: startTitle, url: "#get-started", depth: 2 },
    ],
    tocTitle,
  );
  return (
    <TOCLayout toc={toc}>
      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-7">
        {heading}
        <div id="popular-paths" className="relative scroll-mt-20">
          <Icon
            name="search"
            className="text-muted-foreground absolute top-3.5 left-3.5 size-4"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            className="h-11 pl-10"
            aria-label={searchLabel}
            placeholder={searchLabel}
          />
        </div>
        <nav className="mt-3 flex flex-wrap gap-2" aria-label={searchLabel}>
          {matches.map((group) => (
            <a
              key={group.id}
              href={`#category-${group.id}`}
              className="bg-muted hover:text-primary flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium"
            >
              {group.title}
              <span className="text-muted-foreground text-xs tabular-nums">
                {group.guides.length}
              </span>
            </a>
          ))}
        </nav>
        {!matches.length && (
          <p role="status" className="text-muted-foreground py-6">
            {t("SEARCH.NO_RESULTS")}
          </p>
        )}
        {matches.map((group) => (
          <section
            key={group.id}
            id={`category-${group.id}`}
            className="mt-9 scroll-mt-20"
          >
            <h2 className="text-xl font-semibold">{group.title}</h2>
            <p className="text-muted-foreground mt-1 mb-4 text-sm">
              {group.description}
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {group.guides.map((guide) => (
                <li key={guide.slug}>{guide.link}</li>
              ))}
            </ul>
          </section>
        ))}
        {children}
      </div>
    </TOCLayout>
  );
}
