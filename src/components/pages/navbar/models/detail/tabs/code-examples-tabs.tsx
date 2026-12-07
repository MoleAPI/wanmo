"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useApiKey } from "@/hooks/ui/use-api-key";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import type { SeoModel } from "../seo/model-seo";
import { InlineApiTest } from "./inline-api-test";
import { testTarget } from "./inline-api-request";

/** Code samples, one tab each. The first tab is the default, so callers put
 *  the most relevant SDK first (Anthropic for Claude models). */
export function CodeExamplesTabs(props: {
  tabs: { id: string; label: string; node: ReactNode }[];
  model: SeoModel;
  offline?: boolean;
}) {
  const t = useTranslations("MODEL_API_TEST");
  const token = useApiKey();
  const [knownSecrets, setKnownSecrets] = useState<string[]>([]);
  if (token.apiKey && !knownSecrets.includes(token.apiKey))
    setKnownSecrets([...knownSecrets, token.apiKey]);
  const [active, setActive] = useState(props.tabs[0]?.id ?? "");
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const available =
    token.isLoggedIn &&
    !!token.apiKey &&
    !token.needsToken &&
    !props.offline &&
    props.model.online !== false &&
    !!testTarget(props.model, active);
  const first = props.tabs[0]?.id;
  if (!first) return null;
  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        if (typeof value === "string") setActive(value);
        setOpen(false);
      }}
      className="min-w-0"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <TabsList variant="line" className="max-w-full min-w-0 overflow-x-auto">
          {props.tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {token.isLoggedIn && (
          <Button
            size="sm"
            variant="outline"
            disabled={!available}
            aria-expanded={available && open}
            aria-controls={drawerId}
            onClick={() => setOpen(!open)}
          >
            {t("TITLE")}
          </Button>
        )}
        {props.offline && (
          <span className="text-muted-foreground text-xs">{t("OFFLINE")}</span>
        )}
      </div>
      {props.tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} keepMounted>
          {tab.node}
        </TabsContent>
      ))}
      <div id={drawerId} className="min-w-0">
        {available && open && (
          <InlineApiTest
            model={props.model}
            tab={active}
            apiKey={token.apiKey!}
            secrets={knownSecrets}
          />
        )}
      </div>
    </Tabs>
  );
}
