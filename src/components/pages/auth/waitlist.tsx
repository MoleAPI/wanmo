"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { rpc } from "@/lib/rpc";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { AuthTurnstile } from "./auth-turnstile";

export function Waitlist({ source }: { source: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const { data: status, isError } = useStatusQuery();
  const ref = useRef<TurnstileInstance>(null);
  const [token, setToken] = useState<string>();
  const [state, setState] = useState<"idle" | "pending" | "error" | "done">(
    "idle",
  );
  const required = status?.turnstile_check;
  const disabled = !status || state === "pending" || (required && !token);
  const user = useAuthQuery().data;
  if (user) return null;
  if (state === "done") return <p role="status">{t("AUTH.WAITLIST.DONE")}</p>;
  return (
    <form
      className="mx-auto flex w-full max-w-sm flex-col items-center gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (disabled) return;
        const email = String(new FormData(e.currentTarget).get("email")).trim();
        setState("pending");
        try {
          const result = await rpc.api.auth.account.waitlist.post({
            email,
            locale,
            source,
            turnstile: required ? token : undefined,
          });
          setState(result.data?.success ? "done" : "error");
        } catch {
          setState("error");
        } finally {
          ref.current?.reset();
          setToken(undefined);
        }
      }}
    >
      <Input
        type="email"
        name="email"
        required
        maxLength={254}
        autoComplete="email"
        aria-label={t("AUTH.FORM.EMAIL")}
        placeholder={t("AUTH.FORM.EMAIL_PLACEHOLDER")}
      />
      {required && status.turnstile_site_key && (
        <AuthTurnstile
          ref={ref}
          siteKey={status.turnstile_site_key}
          onToken={setToken}
        />
      )}
      {required && !status.turnstile_site_key && (
        <p role="alert">{t("AUTH.VERIFICATION.UNAVAILABLE")}</p>
      )}
      {(isError || state === "error") && (
        <p role="alert">{t("ERRORS.REQUEST_FAILED")}</p>
      )}
      <Button type="submit" disabled={disabled}>
        {t("AUTH.WAITLIST.JOIN")}
      </Button>
    </form>
  );
}
