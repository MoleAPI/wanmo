"use client";

import { OwnPurposeObjectionToggle } from "@/components/elements/model/own-purpose-objection-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  conversationSettingsOpenAtom,
  focusMemoryFieldAtom,
  localDataOpenAtom,
} from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useAtom, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AppearanceSubmenu } from "./appearance-submenu";
import { RpNavItems } from "./rp-nav-items";
import { RequestLogListSheet } from "../request-log/request-log-list-sheet";
import { ToolsSubmenu } from "./tools-submenu";

const ConnectAgentSheet = dynamic(
  () =>
    import("@/components/pages/sidebar/chat/agent/connect-agent-sheet").then(
      (m) => m.ConnectAgentSheet,
    ),
  { ssr: false },
);
const ThemeCustomizerSheet = dynamic(
  () =>
    import("@/components/elements/theme/customizer-sheet").then(
      (m) => m.ThemeCustomizerSheet,
    ),
  { ssr: false },
);

export function ChatActionsMenu() {
  const t = useTranslations();
  const convId = useAuiState((s) => s.threadListItem?.remoteId) ?? null;
  const [themeOpen, setThemeOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [consentsOpen, setConsentsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useAtom(conversationSettingsOpenAtom);
  const setDataOpen = useSetAtom(localDataOpenAtom);
  const setFocusMemory = useSetAtom(focusMemoryFieldAtom);

  return (
    <>
      <Button
        variant={settingsOpen ? "secondary" : "ghost"}
        size="sm"
        aria-label={t("CHAT.STUDIO.SETTINGS")}
        aria-pressed={settingsOpen}
        onClick={() => setSettingsOpen(!settingsOpen)}
      >
        <Icon name="settings-2" className="size-4" />
        <span className="hidden lg:inline">{t("CHAT.STUDIO.SETTINGS")}</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="max-w-40 gap-1.5 px-2"
              title={t("COMMON.OPEN_MENU")}
            />
          }
        >
          <Icon name="ellipsis" className="size-5 shrink-0" />
          <span className="sr-only">{t("COMMON.OPEN_MENU")}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-64 max-w-[calc(100vw-1rem)]"
        >
          <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
            <Icon name="settings-2" className="size-4" />
            {t("CHAT.STUDIO.DEFAULT_SETTINGS")}
          </DropdownMenuItem>
          {convId && (
            <DropdownMenuItem
              onClick={() => {
                setFocusMemory(true);
                setSettingsOpen(true);
              }}
            >
              <Icon name="scroll-text" className="size-4" />
              {t("CHAT.MORE.AUTHOR_NOTE")}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setDataOpen(true)}>
            <Icon name="database" className="size-4" />
            {t("CHAT.DATA.TITLE")}
          </DropdownMenuItem>
          <RpNavItems />
          <DropdownMenuSeparator />
          <AppearanceSubmenu onOpenCustomizer={() => setThemeOpen(true)} />
          <ToolsSubmenu
            convId={convId}
            onOpenRequestLogs={() => setLogsOpen(true)}
            onOpenConnectAgent={() => setConnectOpen(true)}
          />
          <DropdownMenuSeparator />
          {/* Guests have no settings page, so revoking lives here too. */}
          <DropdownMenuItem onClick={() => setConsentsOpen(true)}>
            <Icon name="shield-check" className="size-4" />
            {t("CONSENT.MANAGE")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {themeOpen && (
        <ThemeCustomizerSheet open={themeOpen} onOpenChange={setThemeOpen} />
      )}
      {connectOpen && (
        <ConnectAgentSheet open={connectOpen} onOpenChange={setConnectOpen} />
      )}
      <Dialog open={consentsOpen} onOpenChange={setConsentsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("CONSENT.SETTINGS_TITLE")}</DialogTitle>
            <DialogDescription>
              <Link
                href="/consents"
                className="text-primary text-sm underline-offset-4 hover:underline"
              >
                {t("CONSENT.MANAGE")}
              </Link>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 border-t pt-4">
            <h3 className="text-foreground text-sm font-medium">
              {t("OWN_PURPOSE.TITLE")}
            </h3>
            <OwnPurposeObjectionToggle />
          </div>
        </DialogContent>
      </Dialog>
      {logsOpen && convId && (
        <RequestLogListSheet
          convId={convId}
          open={logsOpen}
          onOpenChange={setLogsOpen}
        />
      )}
    </>
  );
}
