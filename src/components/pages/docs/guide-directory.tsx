"use client";

import { TOCLayout } from "@/components/layout/docs/toc";
import { createTOC } from "@/components/layout/docs/toc-utils";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useTranslations } from "next-intl";
import { matchesGuide } from "./guide-search";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Group = {
  id: string;
  title: string;
  description: string;
  guides: { slug: string; name: string; link: ReactNode }[];
};

export function GuideDirectory({
  clearLabel,
  tocTitle,
  searchLabel,
  fallbackTitle,
  startTitle,
  groups,
  heading,
  children,
}: {
  clearLabel: string;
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
  const field = useRef<HTMLInputElement>(null);

  function filter(value: string) {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    url.hash = "";
    window.history.replaceState(null, "", url);
  }

  useEffect(() => {
    const input = field.current;
    if (!input) return;
    function restore() {
      const value = new URLSearchParams(window.location.search).get("q") ?? "";
      if (field.current) field.current.value = value;
      setQuery(value);
    }
    // Preserve text typed before React attached the input handler.
    if (input.value) filter(input.value);
    else restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const matches = groups
    .map((group) => ({
      ...group,
      guides: group.guides.filter((guide) =>
        matchesGuide(guide.name, guide.slug, query),
      ),
    }))
    .filter((group) => group.guides.length > 0);

  const count = matches.reduce(
    (total, group) => total + group.guides.length,
    0,
  );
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
            aria-hidden
            name="search"
            className="text-muted-foreground absolute top-3.5 left-3.5 size-4"
          />
          <Input
            type="search"
            ref={field}
            name="q"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => filter(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                count === 1
              )
                document.getElementById(matches[0].guides[0].slug)?.click();
            }}
            className="border-muted-foreground/90 h-11 pr-12 pl-10 [&::-webkit-search-cancel-button]:hidden"
            aria-label={searchLabel}
            placeholder={searchLabel}
          />
          {query && (
            <button
              type="button"
              aria-label={clearLabel}
              className="text-muted-foreground hover:text-primary absolute inset-y-0 right-0 grid w-11 place-items-center"
              onClick={() => {
                if (field.current) {
                  field.current.value = "";
                  field.current.focus();
                }
                filter("");
              }}
            >
              <Icon name="x" className="size-4" />
            </button>
          )}
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {count ? `${searchLabel} · ${count}` : t("SEARCH.NO_RESULTS")}
        </p>
        <nav className="mt-3 flex flex-wrap gap-1.5" aria-label={searchLabel}>
          {matches.map((group) => (
            <a
              key={group.id}
              href={`#category-${group.id}`}
              className="bg-muted hover:bg-primary/10 hover:text-primary flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium"
            >
              {group.title}
              <span className="text-muted-foreground text-xs tabular-nums">
                {group.guides.length}
              </span>
            </a>
          ))}
        </nav>
        {!matches.length && (
          <p className="text-muted-foreground py-6">{t("SEARCH.NO_RESULTS")}</p>
        )}
        {matches.map((group) => (
          <section
            key={group.id}
            id={`category-${group.id}`}
            className="mt-9 scroll-mt-20"
          >
            <h2 className="text-lg font-semibold">{group.title}</h2>
            <p className="text-muted-foreground mt-1 mb-4 text-sm">
              {group.description}
            </p>
            <ul className="grid gap-x-5 sm:grid-cols-2">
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
