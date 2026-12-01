"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useConversationsQuery } from "@/hooks/ai/chat-hook";
import { useExportConversation } from "@/hooks/ai/rp/conversations";
import { getLocalDb } from "@/lib/db/client/client";
import { getTableStorageStats } from "@/lib/db/client/data/diagnostics/diagnostics";
import { readActiveBranchTranscript } from "@/lib/db/client/data/chat/chat";
import { downloadBlob } from "@/lib/utils/client";
import { localDataOpenAtom, localPrivacyOpenAtom } from "@/store/chat-store";
import { useQuery } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DatabaseSubmenu } from "./chat-actions-menu/database-submenu";
import { summarizeLocalData } from "./local-data-summary";

export function LocalDataDialogs() {
  const t = useTranslations();
  const [privacy, setPrivacy] = useAtom(localPrivacyOpenAtom);
  const [data, setData] = useAtom(localDataOpenAtom);
  return (
    <>
      <Dialog open={privacy} onOpenChange={setPrivacy}>
        <DialogContent className="border-border max-h-[90dvh] overflow-y-auto rounded-none border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("CHAT.DATA.PRIVACY_TITLE")}</DialogTitle>
            <DialogDescription>{t("CHAT.DATA.PRIVACY_BODY")}</DialogDescription>
          </DialogHeader>
          <ol className="space-y-4">
            {(["database", "download", "lock"] as const).map((icon, index) => (
              <li key={icon} className="flex gap-3">
                <Icon
                  name={icon}
                  className="text-primary mt-0.5 size-5 shrink-0"
                />
                <span className="text-primary font-semibold">{index + 1}</span>
                <p className="text-sm leading-relaxed">
                  {t(
                    ("CHAT.LIBRARY.PRIVACY_" +
                      (index + 1)) as "CHAT.LIBRARY.PRIVACY_1",
                  )}
                </p>
              </li>
            ))}
          </ol>
          <div className="border-destructive/40 bg-destructive/5 flex gap-3 border p-4 text-red-700 dark:text-red-300">
            <Icon name="triangle-alert" className="size-5 shrink-0" />
            <ol className="space-y-3 text-sm leading-relaxed">
              {[1, 2, 3].map((index) => (
                <li key={index} className="flex gap-3">
                  <span className="font-semibold">{index}</span>
                  <p>
                    {t(
                      ("CHAT.LIBRARY.WARNING_" +
                        index) as "CHAT.LIBRARY.WARNING_1",
                    )}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setPrivacy(false);
                setData(true);
              }}
            >
              {t("CHAT.DATA.OPEN")}
            </Button>
            <Button variant="outline" onClick={() => setPrivacy(false)}>
              {t("CHAT.DATA.UNDERSTOOD")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {data && <LocalDataDialog onClose={() => setData(false)} />}
    </>
  );
}

function LocalDataDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const conversations = useConversationsQuery();
  const exportConversation = useExportConversation();
  const stats = useQuery({
    queryKey: ["local-data-stats"],
    queryFn: async () => {
      const [estimate, tables, database] = await Promise.allSettled([
        navigator.storage?.estimate(),
        getTableStorageStats(),
        getLocalDb().then((db) => db?.getDatabaseInfo()),
      ]);
      return {
        usage:
          estimate.status === "fulfilled" ? estimate.value?.usage : undefined,
        database:
          database.status === "fulfilled"
            ? database.value?.databaseSizeBytes
            : undefined,
        categories: summarizeLocalData(
          tables.status === "fulfilled" && Array.isArray(tables.value)
            ? tables.value
            : undefined,
        ),
      };
    },
  });
  const counts = useQuery({
    queryKey: ["local-conversation-counts"],
    queryFn: async () => {
      const db = await getLocalDb();
      const result = await db?.exec(
        "SELECT conv_id, count(*) FROM messages GROUP BY conv_id",
        [],
        "all",
      );
      return new Map(
        result?.rows.map((row) => [String(row[0]), Number(row[1])]) ?? [],
      );
    },
  });
  const formatBytes = (value?: number | null) =>
    value == null
      ? "—"
      : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / 1024)} KiB`;
  const visible = (conversations.data ?? []).filter((c) =>
    (c.title ?? t("CHAT.NEW_CONVERSATION"))
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const allSelected =
    visible.length > 0 && visible.every((c) => selected.has(c.id));
  const exportSelected = async (format: "json" | "markdown") => {
    setBusy(true);
    try {
      const { zipSync, strToU8 } = await import("fflate");
      const files: Record<string, Uint8Array> = {};
      for (const id of selected) {
        const name = `chat-${encodeURIComponent(id)}.${format === "json" ? "json" : "md"}`;
        const conv = conversations.data?.find((c) => c.id === id);
        const text =
          format === "json"
            ? JSON.stringify(
                await exportConversation.mutateAsync({
                  convId: id,
                  format: "native",
                }),
                null,
                2,
              )
            : `# ${(conv?.title ?? t("CHAT.NEW_CONVERSATION")).replace(/[\r\n]/g, " ")}\n\n${await readActiveBranchTranscript(id)}`;
        files[name] = strToU8(text);
      }
      const names = Object.keys(files);
      if (names.length === 1)
        downloadBlob(
          new Blob([files[names[0]] as Uint8Array<ArrayBuffer>], {
            type:
              format === "json"
                ? "application/json"
                : "text/markdown;charset=utf-8",
          }),
          names[0],
        );
      else if (names.length > 1)
        downloadBlob(
          new Blob([zipSync(files) as Uint8Array<ArrayBuffer>], {
            type: "application/zip",
          }),
          `chats-${format}.zip`,
        );
    } catch {
      toast.error(t("CHAT.MORE.EXPORT_FAILED"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="border-border max-h-[90dvh] overflow-y-auto rounded-none border sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("CHAT.DATA.TITLE")}</DialogTitle>
          <DialogDescription>{t("CHAT.DATA.DESCRIPTION")}</DialogDescription>
        </DialogHeader>
        <section className="space-y-2">
          <div className="bg-accent flex flex-wrap gap-x-6 gap-y-2 border p-3">
            <span>
              {t("CHAT.DATA.SITE_USAGE")}: {formatBytes(stats.data?.usage)}
            </span>
            <span>
              {t("CHAT.DATA.DATABASE")}: {formatBytes(stats.data?.database)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(stats.data?.categories ?? summarizeLocalData(undefined)).map(
              (category) => (
                <div className="border p-3" key={category.key}>
                  <div className="font-medium">
                    {t(`CHAT.DATA.${category.key}`)}
                  </div>
                  <div className="text-muted-foreground mt-1 text-xs">
                    {category.count == null
                      ? "—"
                      : t("COMMON.TOTAL_COUNT", { count: category.count })}{" "}
                    · {formatBytes(category.bytes)}
                  </div>
                </div>
              ),
            )}
          </div>
          <p className="text-muted-foreground text-xs">
            {t("CHAT.DATA.ESTIMATE_NOTE")}
          </p>
        </section>
        <DatabaseSubmenu panel />
        <section className="space-y-3 border-t pt-4">
          <h3 className="font-medium">{t("CHAT.DATA.SELECT_CHATS")}</h3>
          <Input
            aria-label={t("CHAT.SEARCH_PLACEHOLDER")}
            placeholder={t("CHAT.SEARCH_PLACEHOLDER")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-none"
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={allSelected}
              disabled={!visible.length}
              onChange={() =>
                setSelected((previous) => {
                  const next = new Set(previous);
                  for (const c of visible) {
                    if (allSelected) next.delete(c.id);
                    else next.add(c.id);
                  }
                  return next;
                })
              }
            />
            {t("CHAT.DATA.SELECT_ALL")}
          </label>
          <div className="max-h-48 overflow-y-auto border">
            {visible.map((c) => (
              <label
                className="hover:bg-accent flex items-center gap-3 border-b p-3 last:border-0"
                key={c.id}
              >
                <input
                  type="checkbox"
                  checked={selected.has(c.id)}
                  onChange={(e) =>
                    setSelected((previous) => {
                      const next = new Set(previous);
                      if (e.target.checked) next.add(c.id);
                      else next.delete(c.id);
                      return next;
                    })
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {c.title || t("CHAT.NEW_CONVERSATION")}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {counts.data
                      ? t("CHAT.DATA.MESSAGE_COUNT", {
                          count: counts.data.get(c.id) ?? 0,
                        })
                      : "—"}{" "}
                    ·{" "}
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(new Date(c.updatedAt))}
                  </span>
                </span>
              </label>
            ))}
            {!visible.length && (
              <p className="text-muted-foreground p-3">
                {conversations.isError
                  ? t("CHAT.DATA.READ_FAILED")
                  : t("CHAT.NO_CONVERSATIONS")}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!selected.size || busy}
              onClick={() => void exportSelected("json")}
            >
              {t("CHAT.DATA.EXPORT_JSON")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!selected.size || busy}
              onClick={() => void exportSelected("markdown")}
            >
              {t("CHAT.DATA.EXPORT_MARKDOWN")}
            </Button>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
