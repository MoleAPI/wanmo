"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { trackEvent } from "@/lib/analytics";
import { getSetupGuide } from "@/components/pages/docs/setup-guides";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import { useCreateScopedKeyMutation } from "@/hooks/billing/token-hook";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import { Link } from "@/i18n/navigation";
import { dollarsToQuota } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { useState } from "react";

// Key names double as the tab ids and the setup-guide slugs.
const CLIENTS = [
  { id: "claude-code", label: "Claude Code" },
  { id: "codex", label: "Codex" },
  { id: "cursor", label: "Cursor" },
] as const;

type ClientId = (typeof CLIENTS)[number]["id"];

const DEFAULT_CAP_USD = 20;
const KEY_PLACEHOLDER = "YOUR_API_KEY";
const MCP_MANIFEST = "/.well-known/mcp.json";

export function ConnectAgentSheet(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const isMobile = useIsMobile();

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
      >
        <SheetHeader>
          <SheetTitle>{t("CHAT.CONNECT.TITLE")}</SheetTitle>
          <SheetDescription>{t("CHAT.CONNECT.DESC")}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <Tabs defaultValue={CLIENTS[0].id}>
            <TabsList>
              {CLIENTS.map((client) => (
                <TabsTrigger key={client.id} value={client.id}>
                  {client.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {CLIENTS.map((client) => (
              <TabsContent key={client.id} value={client.id} className="pt-3">
                <ClientPanel client={client.id} />
              </TabsContent>
            ))}
          </Tabs>
          <p className="text-muted-foreground mt-6 text-xs">
            {t("CHAT.CONNECT.MCP")}{" "}
            <a
              href={MCP_MANIFEST}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-mono hover:underline"
            >
              {MCP_MANIFEST}
            </a>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ClientPanel(props: { client: ClientId }) {
  const t = useTranslations();
  const signedIn = !!useAuthQuery().data;
  const loginRedirect = useLoginRedirect();
  const createKey = useCreateScopedKeyMutation();
  const [cap, setCap] = useState(String(DEFAULT_CAP_USD));
  const [key, setKey] = useState<string | null>(null);
  const [readBackFailed, setReadBackFailed] = useState(false);

  // The setup-guides registry is the one source for client config.
  const guide = getSetupGuide(props.client);
  const config = guide?.agentConfig;
  const capUsd = Number(cap);
  const capValid = Number.isFinite(capUsd) && capUsd > 0;
  const snippet = config
    ? config.value.replaceAll(KEY_PLACEHOLDER, key ?? KEY_PLACEHOLDER)
    : null;

  const create = () => {
    setReadBackFailed(false);
    createKey.mutate(
      { name: props.client, capQuota: dollarsToQuota(capUsd) },
      {
        onSuccess: (created) => {
          setKey(created);
          setReadBackFailed(created === null);
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      {signedIn ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`cap-${props.client}`} className="text-xs">
              {t("CHAT.CONNECT.CAP_LABEL")}
            </Label>
            <Input
              id={`cap-${props.client}`}
              type="number"
              inputMode="decimal"
              min={1}
              step={1}
              value={cap}
              onChange={(e) => setCap(e.target.value)}
              className="h-9 w-28"
            />
          </div>
          <Button
            onClick={create}
            disabled={!capValid || createKey.isPending}
            className="h-9"
          >
            <Icon name="key-round" className="size-4" />
            {t("CHAT.CONNECT.CREATE_KEY")}
          </Button>
          {capValid && (
            <span className="text-muted-foreground pb-2 text-xs">
              {t("CHAT.CONNECT.CAP", { amount: `$${capUsd}` })}
            </span>
          )}
        </div>
      ) : (
        <Button variant="outline" onClick={() => loginRedirect("/chat")}>
          <Icon name="log-in" className="size-4" />
          {t("CHAT.CONNECT.SIGN_IN")}
        </Button>
      )}

      {key && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Icon name="circle-check" className="text-primary size-3.5" />
          {t("CHAT.CONNECT.CREATED")}
        </p>
      )}
      {readBackFailed && (
        <p className="text-destructive text-xs">
          {t("CHAT.CONNECT.ERROR")}{" "}
          <Link href="/token" className="underline">
            /token
          </Link>
        </p>
      )}

      {config && snippet && (
        <div className="border-border overflow-hidden rounded-none border">
          <div className="bg-muted/60 border-border text-muted-foreground flex items-center justify-between gap-2 border-b px-3 py-1.5 font-mono text-[11px]">
            <span className="truncate">{config.label}</span>
            <CopyButton
              text={snippet}
              onCopied={
                key
                  ? () => trackEvent("api_key_copy", { surface: "onboarding" })
                  : undefined
              }
              iconSize="h-3.5 w-3.5"
              className="hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded-none transition-colors"
            />
          </div>
          <pre className="bg-card text-foreground max-h-72 overflow-auto p-3 font-mono text-xs leading-relaxed">
            <code>{snippet}</code>
          </pre>
        </div>
      )}

      {guide && (
        <Link
          href={guide.href}
          className="text-primary inline-flex items-center gap-1 text-xs hover:underline"
        >
          {t("CHAT.CONNECT.GUIDE")}
          <Icon name="arrow-right" className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
