"use client";

import type { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { AuthTurnstile } from "@/components/pages/auth/auth-turnstile";
import {
  TermsNotice,
  useTermsShown,
} from "@/components/pages/auth/terms-notice";
import { retrySeconds } from "@/components/pages/auth/retry-seconds";
import { Link } from "@/i18n/navigation";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type {
  StripeContactDetailsElement,
  StripeEmbeddedCheckout,
} from "@stripe/stripe-js";
import { Input } from "@/components/ui/input";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";
import { extractErrorDetail } from "@/lib/utils/client";
import { creditPackTier, errorCategory, trackEvent } from "@/lib/analytics";
import { rpc } from "@/lib/rpc";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

type GuestProps = { amount: number; focus: boolean; initialEmail?: string };

export function GuestPayment(props: GuestProps) {
  const t = useTranslations();
  const [key, setKey] = useState<string>();
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<{ client_secret: string; ref: string }>();
  useEffect(() => {
    if (props.initialEmail) return;
    let active = true;
    rpc.api.billing.guest.config
      .post({})
      .then(({ data }) => {
        if (active) setKey(data?.key ?? "");
      })
      .catch(() => {
        if (active) setKey("");
      });
    return () => {
      active = false;
    };
  }, [props.initialEmail]);
  if (props.initialEmail) return <GuestForm {...props} />;
  function close() {
    if (pending.current) return;
    if (order) {
      const url = new URL(window.location.href);
      url.searchParams.set("cancel_guest", order.ref);
      window.location.assign(url);
    } else setOpen(false);
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
    >
      <DialogTrigger
        disabled={key === undefined || !props.amount}
        className="matrix-cta h-11 w-full cursor-pointer rounded-md px-6 text-sm font-semibold disabled:opacity-50"
      >
        {t("BILLING.TOPUP.PAY")} {props.amount > 0 && "$" + props.amount}
      </DialogTrigger>
      <DialogContent className="max-h-[95dvh] overflow-y-auto overscroll-contain max-sm:max-w-full max-sm:px-4 sm:max-w-lg">
        <DialogTitle className="pe-9">
          {t("BILLING.TOPUP.PAY")} ${props.amount} · Stripe
        </DialogTitle>
        {key ? (
          order ? (
            <EmbeddedCard
              publishableKey={key}
              secret={order.client_secret}
              cancel={close}
            />
          ) : (
            <GuestForm
              {...props}
              publishableKey={key}
              onPending={(value) => {
                pending.current = value;
              }}
              onOrder={setOrder}
            />
          )
        ) : (
          <GuestForm {...props} />
        )}
      </DialogContent>
    </Dialog>
  );
}

async function stripeClient(key: string) {
  const { loadStripe } = await import("@stripe/stripe-js/pure");
  const client = await loadStripe(key);
  if (!client) throw new Error("Stripe unavailable");
  return client;
}

export function StripeCheckoutDialog({
  billing,
}: {
  billing: ReturnType<typeof useBillingActions>;
}) {
  const { stripeCheckout: order, closeStripeCheckout } = billing;
  if (!order) return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeStripeCheckout();
      }}
    >
      <DialogContent className="max-h-[95dvh] overflow-y-auto overscroll-contain max-sm:max-w-full max-sm:px-4 sm:max-w-lg">
        <DialogTitle className="pe-9">{order.title} · Stripe</DialogTitle>
        <EmbeddedCard
          publishableKey={order.key}
          secret={order.secret}
          cancel={() => {
            closeStripeCheckout();
            order.hosted();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function EmbeddedCard({
  publishableKey,
  secret,
  cancel,
}: {
  publishableKey: string;
  secret: string;
  cancel: () => void;
}) {
  const t = useTranslations();
  const root = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let card: StripeEmbeddedCheckout | undefined;
    stripeClient(publishableKey)
      .then((stripe) =>
        stripe.createEmbeddedCheckoutPage({ clientSecret: secret }),
      )
      .then((instance) => {
        if (!active || !root.current) return instance.destroy();
        card = instance;
        card.mount(root.current);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      card?.destroy();
    };
  }, [publishableKey, secret]);
  return (
    <>
      {failed && <p role="alert">{t("ERRORS.REQUEST_FAILED")}</p>}
      <button type="button" className="min-h-11 underline" onClick={cancel}>
        {t("BILLING.TOPUP.HOSTED")} ↗
      </button>
      <div ref={root} className="min-h-40 rounded-lg bg-white" />
    </>
  );
}

function GuestForm({
  amount,
  focus,
  initialEmail,
  publishableKey,
  onOrder,
  onPending,
}: GuestProps & {
  publishableKey?: string;
  onPending?: (value: boolean) => void;
  onOrder?: (order: { client_secret: string; ref: string }) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const terms = useTermsShown("register");
  const { data: status, isError } = useStatusQuery();
  const ref = useRef<TurnstileInstance>(null);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [captcha, setCaptcha] = useState<string>();
  const contact = useRef<HTMLDivElement>(null);
  const [hosted, setHosted] = useState(false);
  const [nativeEmail, setNativeEmail] = useState(false);
  const [complete, setComplete] = useState(false);
  const embedded = !!publishableKey && !hosted;
  useEffect(() => {
    if (!publishableKey || hosted || nativeEmail) return;
    let active = true;
    let field: StripeContactDetailsElement | undefined;
    const fallback = () => {
      if (active) setNativeEmail(true);
    };
    const timeout = setTimeout(fallback, 10000);
    stripeClient(publishableKey)
      .then((client) => {
        if (!active || !contact.current) return;
        const element = client
          .elements({ mode: "payment", amount: amount * 100, currency: "usd" })
          .create("contactDetails");
        field = element;
        element.on("loaderror", fallback);
        element.on("ready", () => clearTimeout(timeout));
        element.on("change", (e) => {
          setEmail(e.value.email);
          setComplete(e.complete);
        });
        element.mount(contact.current);
      })
      .catch(() => {
        if (active) setHosted(true);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      field?.destroy();
    };
  }, [publishableKey, hosted, nativeEmail, amount]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  useMarkDirtyForm(!busy && !!email);
  const ready =
    (!embedded || nativeEmail || complete) &&
    !seconds &&
    status &&
    (!status.turnstile_check || captcha);
  async function pay(address: string) {
    if (busy || !ready || !amount) return;
    onPending?.(true);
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
        embedded,
        locale,
        amount,
        turnstile: captcha,
        ...terms,
      });
      if (!result.data) throw result;
      if (result.data.client_secret && onOrder) {
        onPending?.(false);
        return onOrder(result.data);
      }
      if (!result.data.pay_link) throw result;
      window.location.assign(result.data.pay_link);
    } catch (failure) {
      onPending?.(false);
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
        void pay(
          embedded && !nativeEmail
            ? email
            : String(new FormData(event.currentTarget).get("email") ?? ""),
        );
      }}
    >
      {embedded && !nativeEmail ? (
        <div className="min-h-16 rounded-lg bg-white p-3" ref={contact} />
      ) : (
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
            defaultValue={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      )}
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
        {embedded && (
          <button
            type="button"
            className="me-auto min-h-11 underline"
            disabled={busy}
            onClick={() => setHosted(true)}
          >
            {t("BILLING.TOPUP.HOSTED")} ↗
          </button>
        )}
        <button
          type="submit"
          disabled={!ready || busy || !amount}
          aria-busy={busy}
          className="matrix-cta flex h-11 w-full cursor-pointer items-center justify-center rounded-md px-6 text-sm font-semibold disabled:opacity-50 sm:w-auto"
        >
          {embedded
            ? t("SETTINGS.CONTINUE")
            : t("BILLING.TOPUP.PAY") + (amount > 0 ? " $" + amount : "")}
        </button>
      </div>
      <TermsNotice variant="register" />
    </form>
  );
}
