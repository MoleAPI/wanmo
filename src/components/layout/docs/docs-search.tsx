"use client";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Icon } from "@/components/ui/icon";
import { useSearchQuery } from "@/hooks/ops/search-hook";
import { useRouter } from "@/i18n/navigation";
import { docsSearchRecommendations } from "./docs-navigation";
import { env } from "@/lib/config/env";
import type { TranslationKey } from "@/lib/config/constants";
import type { LinkHref } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export function DocsSearch() {
  const t = useTranslations();
  const router = useRouter();
  const itemClass =
    "data-selected:bg-blue-50 data-selected:text-blue-600 dark:data-selected:bg-blue-950 dark:data-selected:text-blue-300 data-selected:**:[svg]:text-blue-600";
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const searchResults = useSearchQuery(query, open);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelect = (href: LinkHref) => {
    router.push(href as Parameters<typeof router.push>[0]);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label={t("SEARCH.PLACEHOLDER")}
        className="text-muted-foreground relative w-full justify-center gap-2 px-0 text-sm font-normal md:justify-start md:px-3 md:pr-12"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" className="size-4" />
        <span className="hidden md:inline">{t("SEARCH.PLACEHOLDER")}</span>
        <kbd className="bg-muted text-muted-foreground pointer-events-none absolute right-2 hidden h-5 items-center gap-1 rounded border px-1.5 font-mono text-xs font-medium opacity-100 select-none md:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("SEARCH.PLACEHOLDER")}
        description={t("SEARCH.START_TYPING")}
        className="top-[10vh] sm:max-w-lg"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t("SEARCH.PLACEHOLDER")}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList className="max-h-[65vh]">
            {query.trim() === "" ? (
              docsSearchRecommendations.map((group) => (
                <CommandGroup key={group.labelKey} heading={t(group.labelKey)}>
                  {group.items.map((item) => {
                    const descriptionKey = item.name.replace(
                      /\.(TITLE|BADGE)$/,
                      ".SUBTITLE",
                    ) as TranslationKey;
                    return (
                      <CommandItem
                        key={item.name}
                        value={item.name}
                        onSelect={() => handleSelect(item.href)}
                        className={itemClass}
                      >
                        <Icon
                          name={item.iconName ?? "book-open"}
                          className="size-4"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-medium">
                            {t(
                              item.name === "DOCS_CHAT.GETTING_STARTED.TITLE"
                                ? "SEARCH.CHAT_GETTING_STARTED"
                                : item.name,
                            )}
                          </span>
                          {t.has(descriptionKey) && (
                            <span className="text-muted-foreground line-clamp-1 text-xs">
                              {t(descriptionKey, { appName: env.appName })}
                            </span>
                          )}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))
            ) : (
              <>
                {!searchResults.isIndexLoaded && (
                  <div className="text-muted-foreground p-4 text-center text-sm">
                    {t("SEARCH.LOADING")}
                  </div>
                )}
                {searchResults.isIndexLoaded &&
                  searchResults.results.length === 0 &&
                  !searchResults.isLoading && (
                    <CommandEmpty>{t("SEARCH.NO_RESULTS")}</CommandEmpty>
                  )}
                {searchResults.results.length > 0 && (
                  <CommandGroup>
                    {searchResults.results.map((result) => (
                      <CommandItem
                        key={result.url}
                        value={result.url}
                        onSelect={() => handleSelect(result.url as LinkHref)}
                        className={itemClass}
                      >
                        <Icon name="file-text" className="size-4" />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">
                              {result.title}
                            </span>
                            <span className="text-muted-foreground shrink-0 text-xs">
                              {result.category}
                            </span>
                          </span>
                          {result.description && (
                            <span className="text-muted-foreground line-clamp-1 text-xs">
                              {result.description}
                            </span>
                          )}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </>
            )}
          </CommandList>
          <div className="text-muted-foreground border-t px-3 py-2 text-xs">
            {t("SEARCH.KEYBOARD_HINT")}
          </div>
        </Command>
      </CommandDialog>
    </>
  );
}
