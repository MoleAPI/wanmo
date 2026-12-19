"use client";
import { KeySnippet } from "@/components/elements/code/api-key-code-block";
import { RequestError } from "@/components/elements/content/request-error";
import { Button } from "@/components/ui/button";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import {
  buildTestRequest,
  parseTestResponse,
  DEFAULT_PROMPTS,
} from "@/components/pages/navbar/models/detail/tabs/inline-api-request";
import { extractErrorDetail } from "@/lib/utils/client";
import { toast } from "sonner";

export function KeySetup({
  apiKey,
  test = false,
}: {
  apiKey: string;
  test?: boolean;
}) {
  const t = useTranslations();
  const [tool, setTool] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof extractErrorDetail>>();
  const auth = useAuthQuery();
  const catalog = usePricingCatalogQuery();
  const [now] = useState(Date.now);
  const models =
    catalog.data?.models.filter(
      (m) =>
        m.type === "text" &&
        m.online !== false &&
        m.chat &&
        (m.release_ts ?? 0) <= now &&
        /^[a-zA-Z0-9._:/+-]+$/.test(m.model_name),
    ) ?? [];
  const model =
    models.find((m) =>
      tool === 0
        ? m.model_name.startsWith("claude-")
        : m.model_name.startsWith("gpt-"),
    ) ?? models[0];
  const name = model?.model_name ?? "model-name";
  const base = env.apiUrl;
  const key = "YOUR_API_KEY";
  const configs = [
    [
      "Claude Code",
      "settings.json",
      JSON.stringify(
        {
          env: {
            ANTHROPIC_BASE_URL: base,
            ANTHROPIC_AUTH_TOKEN: key,
            ANTHROPIC_MODEL: name,
          },
        },
        null,
        2,
      ),
    ],
    [
      "Codex",
      "bash",
      `export WANMO_API_KEY="${key}"\ncodex -m "${name}" -c 'model_provider="wanmo"' -c 'model_providers.wanmo={name="Wanmo",base_url="${base}/v1",wire_api="responses",env_key="WANMO_API_KEY"}'`,
    ],
    [
      "Cursor",
      "OpenAI",
      `Base URL: ${base}/v1\nAPI Key: ${key}\nModel: ${name}`,
    ],
    [
      t("DASHBOARD.OTHER"),
      "curl",
      `curl "${base}/v1/chat/completions" -H "Authorization: Bearer ${key}" -H "Content-Type: application/json" -d '{"model":"${name}","messages":[{"role":"user","content":"Hello"}]}'`,
    ],
  ];
  async function send() {
    if (!model || busy) return;
    setSent(false);
    setBusy(true);
    setResult(undefined);
    try {
      const req = buildTestRequest({
        apiKey,
        model,
        tab: "openai",
        prompt: DEFAULT_PROMPTS.chat,
      });
      const signal = AbortSignal.timeout(req.timeout);
      const response = await fetch(req.url, { ...req.init, signal });
      const parsed = await parseTestResponse(
        response,
        "chat",
        [apiKey],
        signal,
      );
      if (!response.ok || !parsed.text) {
        setResult(
          extractErrorDetail({
            status: response.status,
            responseBody: parsed.raw,
          }),
        );
        return;
      }
      setSent(true);
      toast.success(t("LOGS.TASK.STATUS_VALUES.SUCCESS"));
      await auth.refetch();
    } catch (e) {
      setResult(extractErrorDetail(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-3">
      <KeySnippet
        apiKey={apiKey}
        code={key}
        placeholder={key}
        language={(test ? "1 · " : "") + t("TOKEN.TABLE.KEY")}
      />
      <div className="flex flex-wrap items-center gap-1">
        {test && (
          <span className="w-full text-sm font-medium">
            2 · {t("STARTER.TOOL")}
          </span>
        )}
        {configs.map(([label], i) => (
          <Button
            key={label}
            size="sm"
            variant={i === tool ? "default" : "outline"}
            onClick={() => {
              setTool(i);
              setSent(false);
              setResult(undefined);
            }}
            aria-pressed={tool === i}
            disabled={busy}
          >
            {label}
          </Button>
        ))}
      </div>
      <KeySnippet
        apiKey={apiKey}
        code={configs[tool][2]}
        language={configs[tool][1]}
        placeholder={key}
      />
      {test && (
        <>
          <Button
            className="h-auto min-h-10 min-w-0 break-all whitespace-normal"
            disabled={!model || busy}
            onClick={send}
          >
            3 · {t("STARTER.TEST")} {busy ? "…" : model?.model_name}
          </Button>
          {!model && !catalog.isLoading && <p>{t("STARTER.ROUTE")}</p>}
          {sent && <p role="status">{t("LOGS.TASK.STATUS_VALUES.SUCCESS")}</p>}
          {result && <RequestError {...result} />}
        </>
      )}
    </div>
  );
}
