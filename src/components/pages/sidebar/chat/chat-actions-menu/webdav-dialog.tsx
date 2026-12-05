"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DavSync, type DavState } from "@/lib/db/client/webdav/client";
import { browserSnapshotStore } from "@/lib/db/client/webdav/store";
import {
  chatStore,
  convIdAtom,
  reloadLiveThreadFromDb,
} from "@/store/chat-store";
import { useQueryClient } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { webDavOpenAtom } from "@/store/chat-store";
import { DataWarning } from "./data-warning";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

export function WebDavDialog() {
  const t = useTranslations("CHAT.WEBDAV");
  const common = useTranslations();
  const locale = useLocale();
  const [open, setOpen] = useAtom(webDavOpenAtom);
  const [state, setState] = useState<DavState>({
    status: "disconnected",
    auto: false,
  });
  const [copied, setCopied] = useState(false);
  const [destination, setDestination] = useState({
    url: "",
    directory: "wanmo",
    username: "",
  });
  const form = useRef<HTMLFormElement>(null);
  const qc = useQueryClient();
  const [sync] = useState(
    () =>
      new DavSync(
        {
          ...browserSnapshotStore,
          async merge(bytes) {
            await browserSnapshotStore.merge(bytes);
            await qc.invalidateQueries();
            const id = chatStore.get(convIdAtom);
            if (id) await reloadLiveThreadFromDb(id);
          },
        },
        setState,
      ),
  );
  useEffect(() => {
    const timer = setInterval(() => {
      void sync.tick();
    }, 30_000);
    const hide = () => {
      if (document.visibilityState !== "visible") sync.cancel();
    };
    const unload = () => {
      sync.cancel();
      sync.disconnect();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", unload);
    return () => {
      clearInterval(timer);
      sync.cancel();
      sync.disconnect();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", unload);
    };
  }, [sync]);
  const busy = state.status === "busy";
  const connected = state.status !== "disconnected";
  const canSync = ["ready", "skipped", "error"].includes(state.status);
  const errorKey =
    state.error === "url"
      ? "ERROR_URL"
      : state.error === "auth"
        ? "ERROR_AUTH"
        : state.error === "etag"
          ? "ERROR_ETAG"
          : state.error === "decrypt"
            ? "ERROR_DECRYPT"
            : state.error === "format" || state.error === "size"
              ? "ERROR_FORMAT"
              : state.error === "storage"
                ? "ERROR_STORAGE"
                : state.error === "cancelled"
                  ? "ERROR_CANCELLED"
                  : state.error === "initial" || state.error === "review"
                    ? "INITIAL_HELP"
                    : "ERROR_NETWORK";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{common("CHAT.MORE.LOCAL_DB")} · WebDAV</DialogTitle>
          <DialogDescription>{t("PRIVACY")}</DialogDescription>
        </DialogHeader>
        <DataWarning />
        <form
          ref={form}
          className="grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const config = {
              url: String(values.get("url") ?? ""),
              directory: String(values.get("directory") ?? ""),
              username: String(values.get("username") ?? ""),
              password: String(values.get("password") ?? ""),
              passphrase: String(values.get("passphrase") ?? ""),
              media: values.get("media") === "on",
            };
            setDestination({
              url: config.url,
              directory: config.directory,
              username: config.username,
            });
            // Clear secret inputs before any asynchronous work; never render them back.
            for (const name of ["password", "passphrase"]) {
              const input = form.current?.elements.namedItem(name);
              if (input instanceof HTMLInputElement) input.value = "";
            }
            await sync.connect(config);
          }}
        >
          <fieldset
            disabled={busy || connected}
            className="grid min-w-0 gap-3 disabled:opacity-60"
          >
            {(
              [
                [
                  "url",
                  "URL",
                  "url",
                  "https://dav.example.com/remote.php/dav/files/account/",
                ],
                ["directory", "DIRECTORY", "text", "wanmo"],
                ["username", "USERNAME", "text", ""],
                ["password", "PASSWORD", "password", ""],
                ["passphrase", "PASSPHRASE", "password", ""],
              ] as const
            ).map(([name, label, type, placeholder]) => (
              <label key={name} className="grid gap-1.5">
                <span>{t(label)}</span>
                <Input
                  name={name}
                  type={type}
                  placeholder={placeholder}
                  defaultValue={
                    name === "url" ||
                    name === "directory" ||
                    name === "username"
                      ? destination[name]
                      : undefined
                  }
                  autoComplete="off"
                  spellCheck={false}
                  required
                  minLength={name === "passphrase" ? 12 : undefined}
                />
              </label>
            ))}
            <label className="flex items-center gap-2">
              <Checkbox name="media" disabled={busy || connected} />
              {t("MEDIA")}
            </label>
          </fieldset>
          {!connected && <Button type="submit">{t("CONNECT")}</Button>}
        </form>
        <div
          role="status"
          aria-live="polite"
          className="grid gap-2 rounded-lg border p-3 text-sm"
        >
          <p className="font-medium">{t(`STATUS_${state.status}`)}</p>
          <p className="text-muted-foreground">
            {t("LAST_SYNC")}:{" "}
            {state.lastSync
              ? new Date(state.lastSync).toLocaleString(locale)
              : "—"}
          </p>
          {state.error && state.error !== "conflict" && (
            <p className="text-destructive">{t(errorKey)}</p>
          )}
          {["initial-empty", "initial-remote", "conflict", "review"].includes(
            state.status,
          ) && (
            <p className="text-muted-foreground leading-relaxed">
              {t("INITIAL_HELP")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {state.status === "initial-empty" && (
            <Button onClick={() => void sync.sync(true)}>{t("UPLOAD")}</Button>
          )}
          {connected && !busy && state.status !== "initial-empty" && (
            <Button variant="outline" onClick={() => void sync.merge()}>
              {t("MERGE")}
            </Button>
          )}
          {state.status === "review" && (
            <Button onClick={() => void sync.uploadReviewed()}>
              {t("REVIEW_UPLOAD")}
            </Button>
          )}
          {canSync && (
            <Button onClick={() => void sync.sync()}>{t("SYNC")}</Button>
          )}
          {busy && (
            <Button
              variant="outline"
              disabled={state.importing}
              onClick={() => sync.cancel()}
            >
              {common("COMMON.CANCEL")}
            </Button>
          )}
          {connected && !busy && (
            <Button
              variant="ghost"
              onClick={() => {
                sync.disconnect();
                form.current?.reset();
              }}
            >
              {t("DISCONNECT")}
            </Button>
          )}
        </div>
        <div className="grid gap-2 text-sm">
          <label className="flex items-center gap-2">
            <Checkbox
              checked={state.auto}
              disabled={
                !state.auto && !["ready", "skipped"].includes(state.status)
              }
              onCheckedChange={(value) => sync.setAuto(value)}
            />
            {t("AUTO")}
          </label>
          <p className="text-muted-foreground leading-relaxed">
            {t("AUTO_HELP")}
          </p>
        </div>
        <details className="min-w-0 text-sm">
          <summary className="cursor-pointer font-medium">{t("SETUP")}</summary>
          <div className="mt-3 grid gap-3 break-words">
            <p>{t("SETUP_HELP")}</p>
            <p>
              {t("ORIGIN")}:{" "}
              <span className="select-all">
                {typeof location === "undefined" ? "" : location.origin}
              </span>
            </p>
            <pre className="bg-muted overflow-x-auto rounded-md p-3 text-xs whitespace-pre-wrap">
              {
                "GET, PUT, HEAD, OPTIONS\nAuthorization, If-Match, If-None-Match, Content-Type\nAccess-Control-Expose-Headers: ETag"
              }
            </pre>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `${t("SETUP_HELP")}\nhttps://dav.example.com/remote.php/dav/files/account/\nwanmo/wanmo-snapshot-v1.bin\n${t("ORIGIN")}: ${location.origin}\nGET, PUT, HEAD, OPTIONS\nAuthorization, If-Match, If-None-Match, Content-Type\nAccess-Control-Expose-Headers: ETag`,
                  );
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? common("COMMON.COPIED") : t("COPY_SETUP")}
            </Button>
          </div>
        </details>
      </DialogContent>
    </Dialog>
  );
}
