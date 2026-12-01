"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useMediaQuery } from "@/hooks/ui/use-media-query";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { StudioLocale } from "@/lib/studio/demo-manifest";
import { sendStudioHandoff, type StudioHandoff } from "@/lib/studio/handoff";
import { studioMediaType } from "@/lib/studio/studio-params";
import { webStorage } from "@/lib/utils/base";
import {
  chatModelAtom,
  studioSplitAtom,
  conversationSettingsOpenAtom,
} from "@/store/chat-store";
import { useAui, useAuiState } from "@assistant-ui/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";

const LocalDataDialogs = dynamic(
  () => import("../local-data-dialogs").then((m) => m.LocalDataDialogs),
  { ssr: false },
);
const Studio = dynamic(() =>
  import("@/components/pages/navbar/studio/studio-workspace").then(
    (m) => m.StudioWorkspace,
  ),
);
const ConversationOverridesDrawer = dynamic(
  () => import("../overrides").then((m) => m.ConversationOverridesDrawer),
  { ssr: false },
);
const desktop = "(min-width: 1280px)";
const widthKey = "wanmo.chat.studio.width";
const clamp = (n: number) => Math.max(35, Math.min(65, n));

export function useOpenStudio() {
  const router = useRouter();
  const setSplit = useSetAtom(studioSplitAtom);
  return (data: StudioHandoff, fullscreen = false) => {
    const acrossPages = fullscreen || !window.matchMedia(desktop).matches;
    const id = sendStudioHandoff("studio", data, acrossPages);
    if (acrossPages)
      router.push({
        pathname: "/create",
        query: { tab: data.kind, handoff: id },
      });
    else setSplit("open");
  };
}

export function ChatStudioControls() {
  const t = useTranslations("CHAT.STUDIO");
  const aui = useAui();
  const sourceConvId = useAuiState((s) => s.threadListItem?.remoteId);
  const model = useAtomValue(chatModelAtom);
  const catalog = usePricingCatalogQuery().data?.models;
  const split = useAtomValue(studioSplitAtom);
  const setSplit = useSetAtom(studioSplitAtom);
  const isDesktop = useMediaQuery(desktop);
  const openStudio = useOpenStudio();
  const open = (fullscreen: boolean) => {
    if (isDesktop && !fullscreen && split !== "new") {
      setSplit(split === "open" ? "closed" : "open");
      return;
    }
    const selected = catalog?.find((m) => m.model_name === model);
    openStudio(
      {
        kind: (selected && studioMediaType(selected)) || "text",
        prompt: aui.composer().getState().text,
        model: model || undefined,
        sourceConvId: sourceConvId ?? undefined,
      },
      fullscreen,
    );
  };
  return (
    <div className="flex shrink-0 gap-1">
      {isDesktop && (
        <Button
          variant="outline"
          size="sm"
          aria-label={t("SPLIT")}
          title={t("SPLIT")}
          aria-pressed={isDesktop ? split === "open" : undefined}
          onClick={() => open(false)}
        >
          <Icon name="panel-left" className="size-4 rotate-180" />
          <span>{t("SPLIT")}</span>
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={t("WORKSPACE")}
        title={t("WORKSPACE")}
        onClick={() => open(true)}
      >
        <Icon name="external-link" className="size-4" />
        <span>{t("WORKSPACE")}</span>
      </Button>
    </div>
  );
}

type Props = {
  children: React.ReactNode;
  locale: StudioLocale;
  apiUrl: string;
  siteOrigin: string;
  keyVar: string;
};

export function ChatStudioSplit({ children, ...studio }: Props) {
  const t = useTranslations("CHAT.STUDIO");
  const split = useAtomValue(studioSplitAtom);
  const isDesktop = useMediaQuery(desktop);
  const sourceConvId =
    useAuiState((s) => s.threadListItem?.remoteId) ?? undefined;
  const pathname = usePathname();
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => {
    const saved = Number(webStorage("localStorage")?.getItem(widthKey));
    return Number.isFinite(saved) && saved > 0 ? clamp(saved) : 50;
  });
  const resize = (next: number, save: boolean) => {
    const value = clamp(Math.round(next));
    setWidth(value);
    if (save) {
      try {
        webStorage("localStorage")?.setItem(widthKey, String(value));
      } catch {
        /* The in-memory size still applies. */
      }
    }
  };
  const returnToChat = (data: StudioHandoff) => {
    const standalone = [
      "/chat/providers",
      "/chat/presets",
      "/chat/cards",
    ].includes(pathname);
    const id = sendStudioHandoff("chat", { ...data, sourceConvId }, standalone);
    if (standalone)
      router.push(
        sourceConvId
          ? {
              pathname: "/chat/[convId]",
              params: { convId: sourceConvId },
              query: { handoff: id },
            }
          : { pathname: "/chat", query: { handoff: id } },
      );
  };
  const [settingsOpen, setSettingsOpen] = useAtom(conversationSettingsOpenAtom);
  const settingsDesktop = useMediaQuery("(min-width: 1024px)");
  const visible = isDesktop && split === "open";
  return (
    <div ref={container} className="flex min-h-0 min-w-0 flex-1">
      <LocalDataDialogs />
      <div className="flex min-h-0 min-w-0 flex-1">{children}</div>
      {settingsOpen && (
        <ConversationOverridesDrawer
          convId={sourceConvId ?? null}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          embedded={settingsDesktop}
        />
      )}
      {visible && (
        <div
          role="separator"
          aria-label={t("RESIZE")}
          aria-orientation="vertical"
          aria-valuemin={35}
          aria-valuemax={65}
          aria-valuenow={width}
          tabIndex={0}
          className="bg-border hover:bg-primary/40 focus-visible:bg-primary/50 flex w-2 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (
              !e.currentTarget.hasPointerCapture(e.pointerId) ||
              !container.current
            )
              return;
            const box = container.current.getBoundingClientRect();
            resize(((box.right - e.clientX) / box.width) * 100, false);
          }}
          onPointerUp={() => resize(width, true)}
          onKeyDown={(e) => {
            const next = {
              ArrowLeft: width + 2,
              ArrowRight: width - 2,
              Home: 35,
              End: 65,
            }[e.key];
            if (next !== undefined) {
              e.preventDefault();
              resize(next, true);
            }
          }}
        >
          <Icon name="grip-vertical" className="pointer-events-none h-5 w-2" />
        </div>
      )}
      {split !== "new" && (
        <aside
          aria-label={t("SPLIT")}
          hidden={!visible}
          className="min-w-0 shrink-0 overflow-y-auto overscroll-contain"
          style={{ width: width + "%" }}
        >
          <Studio
            {...studio}
            embedded
            sourceConvId={sourceConvId ?? undefined}
            preset={{ kind: "none" }}
            onReturnToChat={returnToChat}
          />
        </aside>
      )}
    </div>
  );
}
