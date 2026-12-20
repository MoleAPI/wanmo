"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassAuthCard } from "@/components/ui/glass-auth-card";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";
import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import { rpc } from "@/lib/rpc";
import { extractErrorDetail } from "@/lib/utils/client";
import { deleteCookie, getCookie } from "cookies-next/client";
import { retrySeconds } from "./retry-seconds";
import { AFF_CODE_KEY, RESEND_COOLDOWN_SECONDS } from "@/lib/config/constants";
import { finishLogin } from "./auth-redirect-capture";
import type { VerificationMethod } from "@/lib/validation/auth";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AuthTurnstile } from "./auth-turnstile";
import { TwoFAForm } from "./twofa-form";
import { TermsNotice, useTermsShown } from "./terms-notice";

const api = rpc.api.auth.account.login["email-link"];
export function EmailLinkForm({
  initialEmail = "",
  landing = false,
  onPassword,
}: {
  initialEmail?: string;
  landing?: boolean;
  onPassword?: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { data: status, isError } = useStatusQuery();
  const [email, setEmail] = useState(initialEmail);
  // The server-rendered input can be filled before the form hydrates.
  const captureEmail = useCallback((input: HTMLInputElement | null) => {
    if (input?.value) setEmail(input.value);
  }, []);
  const [sent, setSent] = useState(false);
  // Returning from the inbox must not apply a pending update mid-verification.
  useMarkDirtyForm(email.length > 0 || sent);
  const [seconds, setSeconds] = useState(0);
  const [verifyLimited, setVerifyLimited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<{
    flow_token: string;
    methods?: VerificationMethod[];
  }>();
  const [captcha, setCaptcha] = useState<string>();
  const ref = useRef<TurnstileInstance>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const started = useRef(false);
  const link = useRef<string | null>(null);
  const notice =
    initialEmail || status?.register_enabled === false ? "login" : "register";
  const terms = useTermsShown(notice);
  const required = status?.turnstile_check;
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setInvited(!!getCookie(AFF_CODE_KEY)));
  }, []);
  const enabled = status?.email_link_login === true;
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  function finish() {
    deleteCookie(AFF_CODE_KEY);
    trackEvent(landing ? "email_link_login_link" : "email_link_login_code", {});
    finishLogin(locale);
  }
  async function submit(proof?: { link_secret: string } | { code: string }) {
    if (
      submitting.current ||
      (proof && verifyLimited && seconds > 0) ||
      !enabled ||
      (!proof && (seconds || (required && !captcha)))
    )
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      if (!proof) {
        const result = await api.post({
          email: email.trim(),
          locale,
          ...terms,
          turnstile: captcha,
        });
        if (!result.data?.success) throw result;
        setVerifyLimited(false);
        setSent(true);
        if (codeInput.current) codeInput.current.value = "";
        setSeconds(RESEND_COOLDOWN_SECONDS);
        trackEvent("email_link_requested", {});
      } else {
        const result = await api.verify.post(proof);
        if (!result.data?.success) throw result;
        if (result.data.challenge) setChallenge(result.data.challenge);
        else finish();
      }
    } catch (e) {
      const { code, status } = extractErrorDetail(e);
      if (code === "missing_flow" && landing)
        trackEvent("email_link_wrong_browser", {});
      const retry = retrySeconds(e);
      if (retry) {
        setSeconds(retry);
        setVerifyLimited(!!proof);
        return;
      }
      setError(status === 429 ? "rate_limit_exceeded" : code || "unknown");
    } finally {
      if (!proof) {
        ref.current?.reset();
        setCaptcha(undefined);
      }
      submitting.current = false;
      setBusy(false);
    }
  }

  const submitLink = useEffectEvent((link_secret: string | null) => {
    if (link_secret) void submit({ link_secret });
    else setError("email_link_invalid");
  });
  useLayoutEffect(() => {
    if (!landing || started.current) return;
    if (location.hash) {
      link.current = new URLSearchParams(location.hash.slice(1)).get("l");
      history.replaceState(history.state, "", location.pathname);
    }
    if (!enabled) return;
    started.current = true;
    const secret = link.current;
    link.current = null;
    queueMicrotask(() => submitLink(secret));
  }, [landing, enabled]);

  if (challenge)
    return (
      <TwoFAForm
        flowToken={challenge.flow_token}
        methods={challenge.methods}
        onSuccess={finish}
      />
    );
  const wrong = landing && error === "missing_flow";
  const failed =
    error === "email_link_expired" ||
    error === "email_link_code_attempts" ||
    (!landing && error === "missing_flow");
  const message = wrong
    ? t("AUTH.EMAIL_LINK.RETURN")
    : failed
      ? t("AUTH.EMAIL_LINK.EXPIRED")
      : error === "email_link_invalid"
        ? t("AUTH.EMAIL_LINK.INVALID")
        : error === "email_link_disabled" || error === "turnstile_failed"
          ? t("AUTH.VERIFICATION.UNAVAILABLE")
          : error === "rate_limit_exceeded"
            ? t("ERRORS.RATE_LIMITED")
            : t("ERRORS.REQUEST_FAILED");
  if (landing)
    return (
      <GlassAuthCard title={t("AUTH.LOGIN.TITLE")}>
        <p className="text-center text-sm" role="status">
          {!enabled && (status || isError)
            ? t("AUTH.VERIFICATION.UNAVAILABLE")
            : error
              ? message
              : t("AUTH.LOGGING_IN")}
        </p>
        {(error || !enabled) && (
          <Link
            href="/login"
            className="mt-4 block text-center text-sm underline"
          >
            {t("NAV.LOG_IN")}
          </Link>
        )}
      </GlassAuthCard>
    );
  return (
    <GlassAuthCard
      title={t(sent ? "AUTH.EMAIL_LINK.CHECK" : "AUTH.EMAIL_LINK.CONTINUE")}
      description={
        sent ? (
          <bdi className="wrap-anywhere">{email}</bdi>
        ) : !initialEmail && invited && status?.register_enabled !== false ? (
          <span className="text-primary">
            {t("CONSOLE.INVITE")}
            {status?.quota_for_invitee && status.quota_per_unit
              ? " +$" + status.quota_for_invitee / status.quota_per_unit
              : ""}
          </span>
        ) : undefined
      }
    >
      <form
        className="grid min-w-0 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(
            sent
              ? { code: String(new FormData(e.currentTarget).get("code")) }
              : undefined,
          );
        }}
      >
        {sent ? (
          <>
            <p className="text-muted-foreground text-center text-sm">
              {t("AUTH.EMAIL_LINK.HINT")}
            </p>
            <Input
              ref={codeInput}
              key="code"
              name="code"
              placeholder="000000"
              aria-label={t("AUTH.FORM.VERIFICATION_CODE")}
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              className="h-12 text-center font-mono text-lg tracking-widest"
              dir="ltr"
            />
            <Button
              type="submit"
              disabled={busy || failed || (verifyLimited && seconds > 0)}
            >
              {t("AUTH.LOGIN.BUTTON")}
            </Button>
          </>
        ) : (
          <Input
            key="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={initialEmail}
            ref={captureEmail}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
            aria-label={t("AUTH.FORM.EMAIL")}
            placeholder={t("AUTH.FORM.EMAIL_PLACEHOLDER")}
            className="h-11"
          />
        )}
        {required &&
          (!sent || !seconds) &&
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
        {error && (
          <p className="text-destructive text-center text-sm" role="alert">
            {message}
          </p>
        )}
        {sent ? (
          <div className="flex flex-wrap justify-center gap-3 text-sm">
            <button
              type="button"
              disabled={busy || !!seconds || (required && !captcha)}
              className="disabled:opacity-60"
              onClick={() => void submit()}
            >
              {seconds
                ? t("CONSOLE.RESEND", { seconds })
                : t("AUTH.VERIFICATION.RESEND")}
            </button>
            <button
              type="button"
              disabled={busy}
              className="underline"
              onClick={() => {
                setSent(false);
                setSeconds(0);
                setEmail("");
                setError("");
                setCaptcha(undefined);
                ref.current?.reset();
              }}
            >
              {t("AUTH.EMAIL_LINK.CHANGE")}
            </button>
          </div>
        ) : (
          <>
            <Button
              type="submit"
              disabled={
                busy || seconds > 0 || !email.trim() || (required && !captcha)
              }
              className="h-11"
            >
              {seconds
                ? t("CONSOLE.RESEND", { seconds })
                : t("AUTH.VERIFICATION.SEND_CODE")}
            </Button>
            <TermsNotice variant={notice} />
            {onPassword ? (
              <button
                type="button"
                className="text-center text-sm underline"
                onClick={onPassword}
              >
                {t("AUTH.EMAIL_LINK.PASSWORD")}
              </button>
            ) : (
              <Link
                href={{ pathname: "/login", query: { mode: "password" } }}
                className="text-center text-sm underline"
              >
                {t("AUTH.EMAIL_LINK.PASSWORD")}
              </Link>
            )}
          </>
        )}
      </form>
    </GlassAuthCard>
  );
}
