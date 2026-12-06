"use client";

import { useState } from "react";
import { useAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NONE_VALUE } from "@/lib/config/constants";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  extensionsAtom,
  extensionsOpenAtom,
  remoteToolName,
  toolPermission,
  type RemoteServer,
  type ToolPermission,
} from "./extensions-store";
import { registryRemoteUrl } from "./mcp-registry-import";
import { syncRemoteTools } from "./mcp-client";
import { MCP_SERVERS } from "@/lib/ecosystem/mcp-registry";
import { SKILLS, skillLocale } from "@/lib/ecosystem/skills-registry";
import { toast } from "sonner";

function Permission({
  name,
  remote = false,
}: {
  name: string;
  remote?: boolean;
}) {
  const t = useTranslations();
  const [settings, set] = useAtom(extensionsAtom);
  return (
    <Select
      value={toolPermission(settings, name, remote)}
      onValueChange={(value) =>
        set({
          ...settings,
          permissions: {
            ...settings.permissions,
            [name]: value as ToolPermission,
          },
        })
      }
    >
      <SelectTrigger
        aria-label={name}
        className="max-w-40 rounded-none text-xs"
      >
        <SelectValue>
          {t(
            toolPermission(settings, name, remote) === "auto"
              ? "CHAT.EXTENSIONS.AUTO"
              : toolPermission(settings, name, remote) === "ask"
                ? "CHAT.EXTENSIONS.ASK"
                : "CHAT.EXTENSIONS.DISABLED",
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="rounded-none">
        <SelectItem value="auto">{t("CHAT.EXTENSIONS.AUTO")}</SelectItem>
        <SelectItem value="ask">{t("CHAT.EXTENSIONS.ASK")}</SelectItem>
        <SelectItem value="disabled">
          {t("CHAT.EXTENSIONS.DISABLED")}
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

export function ExtensionsPanel() {
  const t = useTranslations();
  const locale = skillLocale(useLocale());
  const [open, setOpen] = useAtom(extensionsOpenAtom);
  const [settings, set] = useAtom(extensionsAtom);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [headerName, setHeaderName] = useState("Authorization");
  const [headerValue, setHeaderValue] = useState("");
  const [skill, setSkill] = useState("");
  const [skillName, setSkillName] = useState("");
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setEditing(null);
    setName("");
    setUrl("");
    setHeaderValue("");
  };
  const save = () => {
    try {
      const target = new URL(url);
      if (
        target.protocol !== "https:" ||
        target.username ||
        target.password ||
        url.length > 2048 ||
        headerValue.length > 4096
      )
        throw new Error();
      const existing = settings.servers.find((server) => server.id === editing);
      const server: RemoteServer = {
        id: editing ?? crypto.randomUUID().slice(0, 8),
        name: name.trim(),
        url: target.href,
        headers: !headerName
          ? {}
          : headerValue
            ? { [headerName]: headerValue }
            : (existing?.headers ?? {}),
        enabled: existing?.enabled ?? true,
        tools: [],
      };
      if (!server.name) throw new Error();
      set({
        ...settings,
        servers: editing
          ? settings.servers.map((item) =>
              item.id === editing ? server : item,
            )
          : [...settings.servers, server],
      });
      reset();
    } catch {
      toast.error(t("CHAT.EXTENSIONS.ERROR"));
    }
  };
  const addSkill = (content: string, title: string) => {
    if (!content.trim() || content.length > 64000) {
      toast.error(t("CHAT.EXTENSIONS.ERROR"));
      return;
    }
    set((current) => ({
      ...current,
      skills: [
        ...current.skills,
        {
          id: crypto.randomUUID(),
          name: title.trim() || "SKILL.md",
          content,
          enabled: true,
        },
      ],
    }));
    setSkill("");
    setSkillName("");
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[90dvh] flex-col overflow-y-auto rounded-none sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("CHAT.EXTENSIONS.TITLE")}</DialogTitle>
          <DialogDescription>
            {t("CHAT.EXTENSIONS.LOCAL_ONLY")}
          </DialogDescription>
        </DialogHeader>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">
            {t("CHAT.EXTENSIONS.BUILTIN")}
          </h3>
          {["fetch_page", "run_python", "create_document"].map((tool) => (
            <div
              key={tool}
              className="flex items-center justify-between gap-3 border p-2"
            >
              <code className="text-sm">{tool}</code>
              <Permission name={tool} />
            </div>
          ))}
        </section>
        <section className="space-y-3 border-t pt-3">
          <h3 className="text-sm font-semibold">
            {t("CHAT.EXTENSIONS.REMOTE")}
          </h3>
          {settings.servers.map((server) => (
            <div key={server.id} className="space-y-2 border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={server.enabled}
                    onChange={(e) =>
                      set({
                        ...settings,
                        servers: settings.servers.map((item) =>
                          item.id === server.id
                            ? { ...item, enabled: e.target.checked }
                            : item,
                        ),
                      })
                    }
                  />
                  {server.name}
                </label>
                <span className="text-muted-foreground text-xs break-all">
                  {server.url}
                </span>
              </div>
              {Object.keys(server.headers).map((key) => (
                <p className="text-muted-foreground text-xs" key={key}>
                  {key}: ••••••••
                </p>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const tools = await syncRemoteTools(server);
                      set((current) => ({
                        ...current,
                        servers: current.servers.map((item) =>
                          item.id === server.id ? { ...item, tools } : item,
                        ),
                      }));
                      toast.success(t("COMMON.SAVED"));
                    } catch {
                      toast.error(t("CHAT.EXTENSIONS.ERROR"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t("CHAT.EXTENSIONS.SYNC")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(server.id);
                    setName(server.name);
                    setUrl(server.url);
                    setHeaderName(
                      Object.keys(server.headers)[0] ?? "Authorization",
                    );
                    setHeaderValue("");
                  }}
                >
                  {t("COMMON.EDIT")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    set({
                      ...settings,
                      servers: settings.servers.filter(
                        (item) => item.id !== server.id,
                      ),
                    });
                    if (editing === server.id) reset();
                  }}
                >
                  {t("COMMON.DELETE")}
                </Button>
              </div>
              {server.tools.map((tool) => (
                <div
                  className="flex items-center justify-between gap-2"
                  key={tool.name}
                >
                  <span className="min-w-0 truncate text-xs">
                    {server.name} / {tool.name}
                  </span>
                  <Permission
                    name={remoteToolName(server.id, tool.name)}
                    remote
                  />
                </div>
              ))}
            </div>
          ))}
          <form
            className="grid gap-2 border p-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Input
              required
              maxLength={80}
              aria-label={t("COMMON.NAME")}
              placeholder={t("COMMON.NAME")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              required
              type="url"
              maxLength={2048}
              aria-label="HTTPS URL"
              placeholder="https://example.com/mcp"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs">
              {t("CHAT.EXTENSIONS.AUTH")}
              <Select
                value={headerName || NONE_VALUE}
                onValueChange={(value) =>
                  setHeaderName(value === NONE_VALUE ? "" : (value ?? ""))
                }
              >
                <SelectTrigger
                  aria-label={t("CHAT.EXTENSIONS.AUTH")}
                  className="rounded-none"
                >
                  <SelectValue>
                    {headerName || t("CHAT.OVERRIDES.NONE")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-none">
                  <SelectItem value={NONE_VALUE}>
                    {t("CHAT.OVERRIDES.NONE")}
                  </SelectItem>
                  <SelectItem value="Authorization">Authorization</SelectItem>
                  <SelectItem value="X-API-Key">X-API-Key</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <Input
              type="password"
              autoComplete="new-password"
              maxLength={4096}
              aria-label={t("CHAT.EXTENSIONS.AUTH")}
              placeholder={editing ? "••••••••" : ""}
              value={headerValue}
              onChange={(e) => setHeaderValue(e.target.value)}
            />
            <div className="flex gap-2">
              <Button size="sm" type="submit">
                {t("COMMON.SAVE")}
              </Button>
              {editing && (
                <Button size="sm" type="button" variant="ghost" onClick={reset}>
                  {t("COMMON.CANCEL")}
                </Button>
              )}
            </div>
          </form>
          <details>
            <summary className="cursor-pointer text-sm">
              {t("CHAT.EXTENSIONS.REGISTRY")}
            </summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MCP_SERVERS.map((entry) => {
                const remoteUrl = registryRemoteUrl(entry.configTemplate.code);
                return (
                  <button
                    key={entry.slug}
                    type="button"
                    disabled={!remoteUrl}
                    className="min-h-9 border p-2 text-left text-xs disabled:opacity-60"
                    onClick={() => {
                      if (remoteUrl) {
                        set((current) => ({
                          ...current,
                          servers: [
                            ...current.servers,
                            {
                              id: crypto.randomUUID().slice(0, 8),
                              name: entry.title,
                              url: remoteUrl,
                              headers: {},
                              enabled: true,
                              tools: [],
                            },
                          ],
                        }));
                      }
                    }}
                  >
                    {entry.title}
                    {!remoteUrl && (
                      <span className="ml-2">{t("CHAT.EXTENSIONS.CLI")}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </details>
        </section>
        <section className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-semibold">
            {t("CHAT.EXTENSIONS.SKILLS")}
          </h3>
          {settings.skills.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 border p-2"
            >
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) =>
                    set({
                      ...settings,
                      skills: settings.skills.map((row) =>
                        row.id === item.id
                          ? { ...row, enabled: e.target.checked }
                          : row,
                      ),
                    })
                  }
                />
                {item.name}
              </label>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  set({
                    ...settings,
                    skills: settings.skills.filter((row) => row.id !== item.id),
                  })
                }
              >
                {t("COMMON.DELETE")}
              </Button>
            </div>
          ))}
          <Select
            disabled={busy}
            value={NONE_VALUE}
            onValueChange={async (value) => {
              const entry = SKILLS.find((row) => row.slug === value);
              if (!entry) return;
              setBusy(true);
              try {
                const response = await fetch(
                  `${entry.sourceRepo.replace("https://github.com/", "https://raw.githubusercontent.com/")}/${entry.pinnedRef}/${entry.sourcePath}/SKILL.md`,
                  { signal: AbortSignal.timeout(10000) },
                );
                if (
                  !response.ok ||
                  Number(response.headers.get("content-length") ?? 0) > 64000
                )
                  throw new Error();
                const content = await response.text();
                addSkill(content, entry.title[locale]);
              } catch {
                toast.error(t("CHAT.EXTENSIONS.ERROR"));
              } finally {
                setBusy(false);
              }
            }}
          >
            <SelectTrigger
              aria-label={t("CHAT.EXTENSIONS.REGISTRY")}
              className="w-full rounded-none"
            >
              <SelectValue>{t("CHAT.EXTENSIONS.REGISTRY")}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-none">
              <SelectItem value={NONE_VALUE}>
                {t("CHAT.EXTENSIONS.REGISTRY")}
              </SelectItem>
              {SKILLS.map((entry) => (
                <SelectItem key={entry.slug} value={entry.slug}>
                  {entry.title[locale]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label={t("COMMON.NAME")}
              placeholder={t("COMMON.NAME")}
              value={skillName}
              maxLength={80}
              onChange={(e) => setSkillName(e.target.value)}
            />
            <label className="text-xs">
              {t("CHAT.EXTENSIONS.IMPORT_SKILL")}
              <input
                className="mt-1 block w-full text-xs"
                type="file"
                accept=".md,text/markdown,text/plain"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 64000) {
                    toast.error(t("CHAT.EXTENSIONS.ERROR"));
                    return;
                  }
                  addSkill(await file.text(), skillName || file.name);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <Textarea
            aria-label={t("CHAT.EXTENSIONS.PASTE")}
            placeholder={t("CHAT.EXTENSIONS.PASTE")}
            maxLength={64000}
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!skill.trim()}
            onClick={() => addSkill(skill, skillName)}
          >
            {t("COMMON.SAVE")}
          </Button>
        </section>
        <p className="text-muted-foreground border-t pt-3 text-xs">
          {t("CHAT.EXTENSIONS.KEEP_OPEN")}
        </p>
      </DialogContent>
    </Dialog>
  );
}
