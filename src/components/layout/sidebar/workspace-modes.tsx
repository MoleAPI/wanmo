"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { isStudioTab } from "@/lib/studio/handoff";

export function WorkspaceModes() {
  const t = useTranslations();
  const pathname = usePathname();
  const query = useSearchParams();
  const router = useRouter();
  const requested = query?.get("tab");
  const selected =
    pathname === "/create"
      ? isStudioTab(requested)
        ? requested
        : "image"
      : "chat";
  const modes = ["chat", "image", "video", "text"] as const;
  useEffect(() => {
    const content = document.querySelector("[data-workspace-content]");
    content?.classList.remove("workspace-enter");
    const frame = requestAnimationFrame(() =>
      content?.classList.add("workspace-enter"),
    );
    return () => cancelAnimationFrame(frame);
  }, [pathname, selected]);
  const index = Math.max(0, modes.indexOf(selected as (typeof modes)[number]));
  useEffect(() => {
    router.prefetch("/chat");
    router.prefetch({ pathname: "/create", query: { tab: "image" } });
  }, [router]);
  return (
    <>
      <nav
        data-tour="workspace-modes"
        aria-label={t("STUDIO.CREATE.H1")}
        className="@container relative isolate grid w-full max-w-80 grid-cols-4 rounded-md border p-0.5"
      >
        <span
          aria-hidden
          className="bg-primary/10 absolute inset-y-0.5 left-0.5 -z-10 rounded-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{
            width: "calc((100% - 4px) / 4)",
            transform: `translateX(${index * 100}%)`,
          }}
        />
        {modes.map((mode, i) => (
          <Link
            key={mode}
            href={
              mode === "chat"
                ? "/chat"
                : { pathname: "/create", query: { tab: mode } }
            }
            aria-current={i === index ? "page" : undefined}
            className={`flex min-h-8 min-w-0 items-center justify-center gap-1 rounded-sm px-0.5 text-xs font-medium whitespace-nowrap focus-visible:outline-2 @[15rem]:text-sm ${i === index ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
            onClick={(event) => {
              if (
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              if (i === index) return;
              const navigate = () => {
                if (pathname === "/create" && mode !== "chat") {
                  const url = new URL(window.location.href);
                  url.searchParams.set("tab", mode);
                  for (const key of ["model", "template", "v"])
                    url.searchParams.delete(key);
                  window.history.pushState(null, "", url);
                } else
                  router.push(
                    mode === "chat"
                      ? "/chat"
                      : { pathname: "/create", query: { tab: mode } },
                  );
              };
              navigate();
            }}
          >
            <Icon
              name={
                mode === "chat"
                  ? "message-circle"
                  : mode === "text"
                    ? "file-text"
                    : mode
              }
              className="hidden size-4 shrink-0 @[15rem]:block"
            />
            <span className="truncate">
              {t(
                mode === "chat"
                  ? "NAV.CHAT"
                  : mode === "image"
                    ? "STUDIO.COMMON.TAB_IMAGE"
                    : mode === "video"
                      ? "STUDIO.COMMON.TAB_VIDEO"
                      : "MODELS.MODALITY.TEXT",
              )}
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}

export function StudioSplitButton() {
  const t = useTranslations();
  return (
    <Button
      data-tour="workspace-split"
      variant="outline"
      size="sm"
      className="hidden xl:inline-flex"
      onClick={() => window.dispatchEvent(new Event("wanmo:studio:split"))}
    >
      <Icon name="panel-left" className="size-4 rotate-180" />
      {t("CHAT.STUDIO.SPLIT")}
    </Button>
  );
}
