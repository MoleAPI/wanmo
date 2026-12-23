import { handleAuthResponse } from "@/lib/api/auth";
import { termsShownFields } from "@/lib/api/typebox/auth";
import { signupAttribution } from "@/lib/attribution";
import {
  LOCALES,
  NEW_API_USER,
  SECURITY_PROOF_HEADER,
} from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { customFetch, UpstreamError } from "@/lib/custom-fetch";
import { isRecord } from "@/lib/utils/base";
import { localeUrl } from "@/i18n/navigation";
import { deriveUpstream } from "@/server/constants";
import { serverEnv } from "@/server/env";
import { Elysia, t } from "elysia";
import { sealData, unsealData } from "iron-session";
import { hasLocale } from "next-intl";

type Checkout = {
  ref: string;
  trade_no: string;
  claim_token: string;
  email: string;
  amount: number;
};

const ttl = 86400;
const scope = (ref: string) => ({
  path: "/api/billing/guest/claim/" + ref,
  secure: true,
  httpOnly: true,
  sameSite: "lax" as const,
});

async function postGuest<T>(
  path: string,
  headers: Record<string, string>,
  body: unknown,
) {
  // A signed user id may survive an expired session. Only the order proves ownership.
  const anonymous: Record<string, string> = { ...headers, cookie: "" };
  delete anonymous.Authorization;
  delete anonymous[NEW_API_USER];
  delete anonymous[SECURITY_PROOF_HEADER];
  try {
    return await customFetch<{
      headers: Headers;
      data: { success: boolean; data?: T };
    }>("/api/user/guest/topup/" + path, {
      method: "POST",
      headers: {
        ...anonymous,
        Origin: env.siteOrigin,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    // Never pass through gateway bodies on credential-bearing endpoints.
    if (error instanceof UpstreamError) {
      const headers = new Headers(error.headers);
      if (
        error.status === 429 &&
        !headers.has("retry-after") &&
        isRecord(error.data) &&
        isRecord(error.data.data)
      ) {
        const seconds = error.data.data.retry_after_seconds;
        if (
          typeof seconds === "number" &&
          Number.isSafeInteger(seconds) &&
          seconds > 0
        )
          headers.set("retry-after", String(seconds));
      }
      throw new UpstreamError(error.status, { success: false }, headers);
    }
    throw error;
  }
}

function publishableKey() {
  const key = process.env.STRIPE_PUBLISHABLE_KEY;
  const pattern =
    env.siteOrigin === "https://wanmo.ai"
      ? /^pk_live_[a-zA-Z0-9]+$/
      : /^pk_test_[a-zA-Z0-9]+$/;
  return key && pattern.test(key) ? key : "";
}

export const guestTopUpRoute = new Elysia({ prefix: "/guest" })
  .derive(deriveUpstream)
  .onBeforeHandle(({ request, set, status }) => {
    set.headers["cache-control"] = "no-store";
    if (request.headers.get("origin") !== env.siteOrigin)
      return status(403, { success: false });
  })
  .post("/config", () => ({ key: publishableKey() }))
  .post(
    "/stripe",
    async ({ body, request, upstream, cookie, status }) => {
      const { locale, turnstile, ...fields } = body;
      if ((fields.embedded && !publishableKey()) || !hasLocale(LOCALES, locale))
        return status(400, { success: false });
      const ref = crypto.randomUUID();
      const pricing = env.siteOrigin + localeUrl(locale, "/pricing");
      const query = turnstile ? "?" + new URLSearchParams({ turnstile }) : "";
      const result = await postGuest<{
        pay_link: string;
        client_secret?: string;
        trade_no: string;
        claim_token: string;
      }>("stripe" + query, upstream.headers, {
        ...fields,
        locale,
        payment_method: "stripe",
        success_url: pricing + "?guest=" + ref,
        cancel_url: pricing + "?cancel_guest=" + ref,
        ...signupAttribution(request),
      });
      const order = result.data.data;
      if (
        !result.data.success ||
        !order?.claim_token ||
        !order.trade_no ||
        (fields.embedded
          ? !order.client_secret
          : !/^https:\/\//i.test(order.pay_link))
      )
        return status(400, { success: false });
      const checkout: Checkout = {
        ref,
        email: fields.email,
        amount: fields.amount,
        trade_no: order.trade_no,
        claim_token: order.claim_token,
      };
      // Separate paths let two tabs return in either order without mixing accounts.
      cookie.guest_checkout.set({
        ...scope(ref),
        maxAge: ttl,
        value: await sealData(checkout, {
          password: serverEnv.sessionSecret,
          ttl,
        }),
      });
      if (fields.embedded) return { client_secret: order.client_secret!, ref };
      return { pay_link: order.pay_link };
    },
    {
      body: t.Object(
        {
          email: t.String({ format: "email", maxLength: 254 }),
          embedded: t.Optional(t.Boolean()),
          amount: t.Integer({ minimum: 1, maximum: 10000 }),
          locale: t.String({ maxLength: 16 }),
          turnstile: t.Optional(t.String()),
          ...termsShownFields,
        },
        { additionalProperties: false },
      ),
    },
  )
  .post(
    "/claim/:ref",
    async ({ params: { ref }, body, cookie, upstream, set, status }) => {
      const raw = cookie.guest_checkout.value;
      const login = { status: "login_required", paid: false } as const;
      if (typeof raw !== "string") return login;
      const checkout = await unsealData<Checkout>(raw, {
        password: serverEnv.sessionSecret,
        ttl,
      }).catch(() => null);
      if (checkout?.ref !== ref || !checkout.claim_token) return login;
      const { trade_no, claim_token, email, amount } = checkout;
      const proof = { trade_no, claim_token };
      if (body.cancel) {
        // Restoring the draft does not depend on the provider releasing the hold.
        await postGuest("claim", upstream.headers, {
          ...proof,
          cancel: true,
        }).catch(() => {
          console.warn("Guest checkout cancellation could not be confirmed");
        });
        cookie.guest_checkout.set({ ...scope(ref), maxAge: 0, value: "" });
        return { status: "cancel", email, amount } as const;
      }
      const result = await postGuest<{ status: string; paid: boolean }>(
        "claim",
        upstream.headers,
        proof,
      );
      const data = result.data.data;
      if (!result.data.success || !data) return status(502, { success: false });
      if (data.status === "pending") return { status: "pending" } as const;
      if (data.status === "login_required")
        return data.paid === true
          ? ({ status: "login_required", paid: true, email } as const)
          : login;
      if (data.status !== "ok" || data.paid !== true)
        return status(502, { success: false });
      const session = (await handleAuthResponse(result, cookie, set))?.data;
      if (!session?.access_token || !session.user?.id)
        return status(502, { success: false });
      cookie.guest_checkout.set({ ...scope(ref), maxAge: 0, value: "" });
      return { status: "ok", id: session.user.id, order: trade_no } as const;
    },
    {
      params: t.Object({ ref: t.String({ format: "uuid" }) }),
      body: t.Object({ cancel: t.Boolean() }),
    },
  );
