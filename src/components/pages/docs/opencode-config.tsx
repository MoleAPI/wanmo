"use client";

import { KeySnippet } from "@/components/elements/code/api-key-code-block";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { useState } from "react";

type Choice = {
  id: string;
  vendor: string;
  free: boolean;
  chat: boolean;
  responses: boolean;
};

export function OpenCodeConfig({
  children,
  models,
  chat,
  responses,
}: {
  children: React.ReactNode;
  models: Choice[];
  chat: string;
  responses: string;
}) {
  const t = useTranslations();
  const [id, setId] = useState("");
  const model = models.find((m) => m.id === id);
  const [api, setApi] = useState(
    models.length && !models.some((m) => m.responses) ? "chat" : "responses",
  );
  const code = (api === "chat" ? chat : responses).replace(
    "YOUR_MODEL_ID",
    () => model?.id ?? "YOUR_MODEL_ID",
  );

  return (
    <div className="mt-4 scroll-mt-20" id="opencode-jsonc">
      <div
        id="models"
        className="flex scroll-mt-20 flex-wrap items-center gap-2"
      >
        {models.length > 0 && (
          <select
            name="model"
            aria-label={t("MODELS.COMPARE.SELECT_MODEL")}
            value={id}
            onChange={(event) => {
              const choice = models.find((m) => m.id === event.target.value);
              setId(choice?.id ?? "");
              if (choice && !choice.responses) setApi("chat");
              if (choice && !choice.chat) setApi("responses");
            }}
            className="border-muted-foreground/80 bg-background text-foreground h-11 min-w-0 flex-1 rounded-md border px-2 text-sm"
          >
            <option value="">{t("MODELS.COMPARE.SELECT_MODEL")}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id} · {m.free ? t("BADGE.FREE") : t("BADGE.PAID")} ·{" "}
                {m.chat && m.responses
                  ? "Chat + Responses"
                  : m.chat
                    ? "Chat Completions"
                    : "Responses"}
              </option>
            ))}
          </select>
        )}
        <Link
          className="text-primary py-2 text-sm hover:underline"
          href={model ? modelHref(model.id, model.vendor) : "/models"}
        >
          {model ? t("NAV.PRICING") : t("NAV.MODELS")} →
        </Link>
      </div>
      {children}
      <Tabs
        value={api}
        onValueChange={(value) => setApi(value)}
        className="mt-5"
      >
        <TabsList variant="line" className="max-w-full">
          <TabsTrigger
            value="responses"
            disabled={model && !model.responses}
            className="min-h-9 max-sm:px-1 max-sm:text-xs"
          >
            {t("DOCS.SETUP_GUIDE.COMPAT_RESPONSES")}
          </TabsTrigger>
          <TabsTrigger
            value="chat"
            disabled={model && !model.chat}
            className="min-h-9 max-sm:px-1 max-sm:text-xs"
          >
            {t("DOCS.SETUP_GUIDE.COMPAT_CHAT_COMPLETIONS")}
          </TabsTrigger>
        </TabsList>
        <p role="status" className="sr-only">
          {model?.id ?? "YOUR_MODEL_ID"} ·{" "}
          {api === "chat" ? "Chat Completions" : "Responses"}
        </p>
        <TabsContent value={api}>
          <KeySnippet
            apiKey={null}
            code={code}
            language="jsonc"
            placeholder="YOUR_API_KEY"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
