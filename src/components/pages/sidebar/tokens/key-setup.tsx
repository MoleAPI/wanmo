"use client";
import { KeySnippet } from "@/components/elements/code/api-key-code-block";
import { RequestError } from "@/components/elements/content/request-error";
import { Button } from "@/components/ui/button";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { starterModels, testStarterModels } from "./starter-models";
import { extractErrorDetail } from "@/lib/utils/client";
import { renderQuota } from "@/lib/config/constants";
import { handleElysia } from "@/lib/utils/base";
import { rpc } from "@/lib/rpc";

export function KeySetup({
  apiKey,
  allowedModels,
  showTest,
}: {
  apiKey: string;
  allowedModels?: string[];
  showTest?: boolean;
}) {
  const t = useTranslations();
  const reply = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState(0);
  const [busy, setBusy] = useState(false);
  const [workingModels, setWorkingModels] = useState<Record<number, string>>(
    {},
  );
  const [sent, setSent] = useState<{
    text: string;
    cost?: number;
    balance?: number;
  }>();
  const client = useQueryClient();
  const [result, setResult] = useState<ReturnType<typeof extractErrorDetail>>();
  const auth = useAuthQuery();
  const catalog = usePricingCatalogQuery();
  const [now] = useState(Date.now);
  const candidates = starterModels(catalog.data?.models ?? [], {
    allowedModels,
    now,
    family: ["claude-", "gpt-"][tool],
    working: workingModels[tool],
  });
  const model = candidates[0];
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
    if (!showTest || !model || busy) return;
    setSent(undefined);
    setBusy(true);
    setResult(undefined);
    try {
      const outcome = await testStarterModels(candidates, apiKey);
      if ("error" in outcome) {
        setResult(outcome.error);
        return;
      }
      setWorkingModels((prev) => ({ ...prev, [tool]: outcome.model }));

      setSent({ text: outcome.text });
      const fresh = await auth.refetch();
      let cost: number | undefined;
      if (outcome.requestId) {
        for (let i = 0; i < 3 && cost == null; i++) {
          if (i) await new Promise((resolve) => setTimeout(resolve, 600 * i));
          try {
            cost =
              handleElysia(
                await rpc.api.ops.logs["by-request"].get({
                  query: { request_id: outcome.requestId },
                  fetch: { signal: AbortSignal.timeout(2000) },
                }),
              ).quota ?? undefined;
          } catch {
            /* The usage row can arrive after the reply. */
          }
        }
      }
      setSent({
        text: outcome.text,
        cost,
        balance: fresh.isSuccess ? fresh.data?.quota : undefined,
      });
      for (const key of ["usage-logs", "usage-logs-stat", "dashboard-quota"])
        void client.invalidateQueries({ queryKey: [key] });
    } catch (e) {
      setResult(extractErrorDetail(e));
    } finally {
      setBusy(false);
      requestAnimationFrame(() =>
        reply.current?.scrollIntoView({ block: "nearest" }),
      );
    }
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <KeySnippet
        apiKey={apiKey}
        code={key}
        placeholder={key}
        language={(showTest ? "1 · " : "") + t("TOKEN.TABLE.KEY")}
      />
      <div className="flex flex-wrap items-center gap-1">
        {showTest && (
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
              setSent(undefined);
              setResult(undefined);
            }}
            aria-pressed={tool === i}
            disabled={busy}
          >
            {label}
          </Button>
        ))}
      </div>
      {tool === 0 && (
        <p className="text-muted-foreground text-xs break-words">
          {t("CONSOLE.SETUP")}
        </p>
      )}
      {(!showTest || model) && (
        <KeySnippet
          apiKey={apiKey}
          code={configs[tool][2]}
          language={configs[tool][1]}
          placeholder={key}
        />
      )}
      {showTest && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {candidates.some((item) => !item.is_free) && (
              <span>{t("MODEL_API_TEST.PAID")}</span>
            )}
            <Link className="text-primary underline" href="/models">
              {t("ENTERPRISE.GLANCE.CTA")}
            </Link>
          </div>
          <Button
            className="h-auto min-h-10 min-w-0 break-all whitespace-normal"
            disabled={!model || busy}
            onClick={send}
          >
            3 · {t("STARTER.TEST")} {busy ? "…" : model?.model_name}
          </Button>
          {!model && !catalog.isLoading && (
            <div role="status">
              {t("STARTER.ROUTE")}
              <Button
                variant="link"
                disabled={catalog.isFetching}
                onClick={() => catalog.refetch()}
              >
                {t("MAIN.ACTIONS.TRY_AGAIN")}
              </Button>
            </div>
          )}
          {(sent || result) && (
            <div ref={reply} className="scroll-my-4">
              {sent && (
                <div
                  role="status"
                  className="bg-muted grid gap-2 p-3 text-sm break-words"
                >
                  <p className="font-medium">
                    {t("LOGS.TASK.STATUS_VALUES.SUCCESS")} ·{" "}
                    {workingModels[tool]}
                  </p>
                  <p className="whitespace-pre-wrap">{sent.text}</p>
                  <div className="text-muted-foreground flex flex-wrap gap-3 text-xs">
                    <Link href="/logs" className="text-primary underline">
                      {t("SIDEBAR.LOGS")}
                    </Link>
                    {sent.cost != null && (
                      <span>
                        {t("CONSOLE.COST")} {renderQuota(sent.cost, 6)}
                      </span>
                    )}
                    {sent.balance != null && (
                      <span>
                        {t("BILLING.CURRENT_BALANCE")}{" "}
                        {renderQuota(sent.balance, 6)}
                      </span>
                    )}
                  </div>
                </div>
              )}
              {result && <RequestError surface="api_test" {...result} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
