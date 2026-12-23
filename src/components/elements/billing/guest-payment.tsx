"use client";

import { AuthTurnstile } from "@/components/pages/auth/auth-turnstile";
import {
  TermsNotice,
  useTermsShown,
} from "@/components/pages/auth/terms-notice";
import { retrySeconds } from "@/components/pages/auth/retry-seconds";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";
import { extractErrorDetail } from "@/lib/utils/client";
import { creditPackTier, errorCategory, trackEvent } from "@/lib/analytics";
import { rpc } from "@/lib/rpc";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

export function GuestPayment({
  amount,
  focus,
  initialEmail,
}: {
  amount: number;
  focus: boolean;
  initialEmail?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const terms = useTermsShown("register");
  const { data: status, isError } = useStatusQuery();
  const ref = useRef<TurnstileInstance>(null);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [captcha, setCaptcha] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  useMarkDirtyForm(!!email || busy);
  const ready = !seconds && status && (!status.turnstile_check || captcha);
  async function pay(address: string) {
    if (busy || !ready || !amount) return;
    setBusy(true);
    setError(false);
    trackEvent("checkout_start", {
      mode: "credit_pack",
      tier: creditPackTier(amount) || "custom",
      provider: "stripe",
      method: "card",
      amount,
      surface: "guest",
    });
    try {
      const result = await rpc.api.billing.guest.stripe.post({
        email: address.trim(),
        locale,
        amount,
        turnstile: captcha,
        ...terms,
      });
      if (!result.data?.pay_link) throw result;
      window.location.assign(result.data.pay_link);
    } catch (failure) {
      trackEvent("checkout_error", {
        mode: "credit_pack",
        method: "card",
        stage: "create",
        category: errorCategory(extractErrorDetail(failure)),
      });
      setSeconds(retrySeconds(failure));
      setBusy(false);
      setError(true);
      ref.current?.reset();
      setCaptcha(undefined);
    }
  }
  return (
    <form
      className="grid w-full min-w-0 gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void pay(String(new FormData(event.currentTarget).get("email") ?? ""));
      }}
    >
      <label className="grid gap-1 text-sm">
        {t("AUTH.FORM.EMAIL")}
        <Input
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoFocus={focus}
          required
          maxLength={254}
          className="h-11 text-base"
          placeholder={t("AUTH.FORM.EMAIL_PLACEHOLDER")}
          defaultValue={initialEmail}
          disabled={busy}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {status?.turnstile_check &&
        (status.turnstile_site_key ? (
          <div className="flex justify-center">
            <AuthTurnstile
              ref={ref}
              siteKey={status.turnstile_site_key}
              onToken={setCaptcha}
            />
          </div>
        ) : (
          <p role="alert">{t("AUTH.VERIFICATION.UNAVAILABLE")}</p>
        ))}
      {(isError || error) && (
        <p role="alert" className="text-destructive text-sm">
          {seconds
            ? t("STUDIO.BATCH.RATE_WAIT", { seconds })
            : t("ERRORS.REQUEST_FAILED")}{" "}
          <Link href="/login" className="underline">
            {t("NAV.LOG_IN")}
          </Link>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {email && <bdi className="min-w-0 text-sm wrap-anywhere">{email}</bdi>}
        <button
          type="submit"
          disabled={!ready || busy || !amount}
          aria-busy={busy}
          className="matrix-cta flex h-11 w-full cursor-pointer items-center justify-center rounded-md px-6 text-sm font-semibold disabled:opacity-50 sm:w-auto"
        >
          {t("BILLING.TOPUP.PAY")} {amount > 0 && "$" + amount}
        </button>
      </div>
      <TermsNotice variant="register" />
    </form>
  );
}
