import {
  clearSessionCookies,
  keepLogoutCookie,
  refreshName,
  handleAuthResponse,
  secureAuthCookies,
  setSessionCookies,
} from "@/lib/api/auth";
import {
  loginBody,
  oauthCallbackQuery,
  oauthStateQuery,
  oauthUnbindParams,
  passwordResetBody,
  registerBody,
  termsShownFields,
} from "@/lib/api/typebox/auth";
import { twoFALoginBody, verificationQuery } from "@/lib/api/typebox/common";
import {
  cookieValue,
  readAttributionCookie,
  toAttributionPayload,
} from "@/lib/attribution";
import {
  AFF_CODE_KEY,
  AUTH_REDIRECT_COOKIE,
  AUTH_REDIRECT_QUERY,
  LOCALES,
  NEW_API_USER,
  OAUTH_ERROR_QUERY,
  OAUTH_FLOW_COOKIE,
  OAUTH_BIND_FLOW_COOKIE,
  LOGIN_CHALLENGE_COOKIE,
} from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { customFetch } from "@/lib/custom-fetch";
import { unwrap } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import { sanitizeRedirectPath } from "@/lib/utils/server";
import {
  exchangeOAuthCode,
  generateOAuthCodeQuery,
  getStatus,
  login,
  register,
  resetPassword,
  selfClearBinding,
  sendEmailVerification,
  sendPasswordResetEmail,
  verify2FALogin,
} from "@/openapi";
import { oauthVerifyResultPage } from "@/server/auth/account/oauth-verify.service";
import { resolveSelf } from "@/server/auth/account/self.service";
import { deriveUpstream } from "@/server/constants";
import { Elysia, t } from "elysia";
import { hasLocale } from "next-intl";

const flowCookie = {
  path: "/api/auth/account/login/email-link/verify",
  secure: true,
  httpOnly: true,
  sameSite: "lax",
} as const;

export const authRoute = new Elysia({ prefix: "/account" })
  .derive(deriveUpstream)
  .post(
    "/login",
    async ({ body, cookie, set, upstream }) => {
      const { turnstile, ...loginRequest } = body;
      const res = await login(loginRequest, { turnstile }, upstream);
      return await handleAuthResponse(res, cookie, set);
    },
    { body: loginBody },
  )

  .post(
    "/login/email-link",
    async ({ body, cookie, upstream, request }) => {
      const { turnstile, ...fields } = body;
      // Read the original spelling, including leading zeroes.
      const raw = cookieValue(
        request.headers.get("cookie") ?? "",
        AFF_CODE_KEY,
      );
      let aff: string | undefined;
      if (raw && raw.length <= 384) {
        try {
          const value = decodeURIComponent(raw);
          if (value.length <= 128) aff = value;
        } catch {
          /* Ignore malformed referral cookies. */
        }
      }
      const attribution = readAttributionCookie(
        request.headers.get("cookie") ?? "",
      );
      const query = turnstile ? "?" + new URLSearchParams({ turnstile }) : "";
      const response = await customFetch<{
        data: {
          success?: boolean;
          data?: { flow_token?: string };
          error?: { code?: string };
        };
      }>("/api/user/login/email-link" + query, {
        method: "POST",
        headers: { ...upstream.headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          aff_code: aff,
          attribution: toAttributionPayload(attribution),
        }),
      });
      const token = response.data?.data?.flow_token;
      if (!response.data?.success || typeof token !== "string" || !token)
        return { success: false, code: response.data?.error?.code };
      cookie.email_login.set({ ...flowCookie, value: token, maxAge: 900 });
      return { success: true };
    },
    {
      body: t.Object({
        email: t.String({ format: "email", maxLength: 254 }),
        locale: t.String({ maxLength: 16 }),
        ...termsShownFields,
        turnstile: t.Optional(t.String()),
      }),
    },
  )
  .post(
    "/login/email-link/verify",
    async ({ body, cookie, set, upstream }) => {
      const token = cookie.email_login.value;
      if (typeof token !== "string" || !token)
        return { success: false, code: "missing_flow" } as const;
      const proof =
        "code" in body
          ? { code: body.code }
          : { link_secret: body.link_secret };
      const response = await customFetch<{
        headers: Headers;
        data: { success?: boolean; error?: { code?: string } };
      }>("/api/user/login/email-link/verify", {
        method: "POST",
        headers: {
          ...upstream.headers,
          cookie: "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...proof, flow_token: token }),
      });
      if (!response.data?.success)
        return { success: false, code: response.data?.error?.code } as const;
      const data = (await handleAuthResponse(response, cookie, set))?.data;
      if (!data) return { success: false } as const;
      // A second factor has its own challenge, separate from the email cookie.
      if (
        data.require_verification &&
        data.flow_token &&
        data.flow_token !== token
      ) {
        cookie.email_login.set({ ...flowCookie, value: "", maxAge: 0 });
        return {
          success: true,
          challenge: { flow_token: data.flow_token, methods: data.methods },
        } as const;
      }
      if (!data.access_token || !data.user?.id)
        return { success: false } as const;
      cookie.email_login.set({ ...flowCookie, value: "", maxAge: 0 });
      return { success: true } as const;
    },
    {
      body: t.Union([
        t.Object(
          { code: t.String({ pattern: "^[0-9]{6}$" }) },
          { additionalProperties: false },
        ),
        t.Object(
          { link_secret: t.String({ minLength: 1, maxLength: 256 }) },
          { additionalProperties: false },
        ),
      ]),
    },
  )
  .post(
    "/login/2fa",
    async ({ body, cookie, set, upstream }) => {
      const res = await verify2FALogin(body, upstream);
      return await handleAuthResponse(res, cookie, set);
    },
    { body: twoFALoginBody },
  )

  .post(
    "/register",
    async ({ body, cookie, set, upstream }) => {
      const { turnstile, ...registerRequest } = body;
      const res = await register(registerRequest, { turnstile }, upstream);
      return await handleAuthResponse(res, cookie, set);
    },
    { body: registerBody },
  )

  .post(
    "/waitlist",
    async ({ body, upstream }) => {
      const { turnstile, email, locale, source } = body;
      const query = turnstile ? "?" + new URLSearchParams({ turnstile }) : "";
      const res = await customFetch<{ data: { success?: boolean } }>(
        "/api/waitlist" + query,
        {
          ...upstream,
          method: "POST",
          headers: { ...upstream.headers, "Content-Type": "application/json" },
          body: JSON.stringify({ email, locale, source }),
        },
      );
      return { success: res.data?.success === true };
    },
    {
      body: t.Object({
        email: t.String({ format: "email", maxLength: 254 }),
        locale: t.String({ maxLength: 16 }),
        source: t.Optional(t.String({ maxLength: 64 })),
        turnstile: t.Optional(t.String()),
      }),
    },
  )

  .post("/logout", async ({ cookie, upstream, request, status }) => {
    const origin = request.headers.get("origin");
    if (origin !== env.siteOrigin) return status(403, { success: false });

    const headers = upstream.headers;
    headers.Origin = origin;
    if (headers.Authorization)
      headers.Authorization = "Bearer " + headers.Authorization;
    const refresh = cookie[refreshName].value;
    headers.cookie =
      typeof refresh === "string"
        ? refreshName + "=" + encodeURIComponent(refresh)
        : "";
    clearSessionCookies(cookie);
    const res = await customFetch<{ data: { success: boolean } }>(
      "/api/user/auth/logout",
      { method: "POST", headers },
    ).catch(() => null);
    if (!res?.data?.success) logger.warn("Logout: upstream revocation failed");
    return { success: true };
  })

  // Server Components find expired sessions but cannot write cookies; they
  // redirect here so the dead token is cleared before /login.
  .get(
    "/expired",
    ({ cookie, query, set }) => {
      clearSessionCookies(cookie);
      const locale = hasLocale(LOCALES, query.locale)
        ? query.locale
        : LOCALES[0];
      const next = query.next ? sanitizeRedirectPath(query.next) : null;
      const search = next
        ? `?${new URLSearchParams({ [AUTH_REDIRECT_QUERY]: next })}`
        : "";
      set.status = 302;
      set.headers.location = `/${locale}/login${search}`;
    },
    { query: t.Object({ locale: t.String(), next: t.Optional(t.String()) }) },
  )

  // 419 is the expired-session status; 401 is a plain guest.
  .get("/self", async ({ cookie, request, status }) => {
    const self = await resolveSelf(request, cookie);
    return self.user ?? status(self.expired ? 419 : 401);
  })

  .get("/status", async () => {
    const response = unwrap(await getStatus());
    return {
      ...response,
      data: response.data as typeof response.data & {
        email_link_login?: boolean;
        quota_for_new_user?: number;
        quota_for_invitee?: number;
        quota_for_inviter?: number;
        referral_commission_percent?: number;
        quota_per_unit?: number;
      },
    };
  })

  .get(
    "/oauth/state",
    async ({ query, upstream, cookie }) => {
      const res = await generateOAuthCodeQuery(
        { ...query, redirect_uri: query.redirect },
        upstream,
      );
      const body = unwrap(res);
      const siteHost = new URL(env.siteOrigin).hostname;
      if (
        query.action === "bind" &&
        "data" in body &&
        typeof body.data === "string" &&
        siteHost.includes(".")
      )
        cookie[OAUTH_BIND_FLOW_COOKIE].set({
          value: body.data,
          domain: siteHost,
          path: "/api/oauth",
          maxAge: 15 * 60,
          httpOnly: true,
          secure: true,
          sameSite: "lax",
        });
      if ("data" in body && typeof body.data === "string")
        cookie[OAUTH_FLOW_COOKIE].set({
          value: body.data,
          path: "/api/auth/account/oauth",
          maxAge: 15 * 60,
          httpOnly: true,
          secure: secureAuthCookies,
          sameSite: "lax",
        });
      return body;
    },
    { query: oauthStateQuery },
  )

  .get(
    "/oauth/callback",
    async ({ query, cookie, set, request }) => {
      // Not Elysia's redirect(): it leaves the location RELATIVE, and Next
      // re-parses that through undici on the way out, which rejects "/login"
      // with "Failed to parse URL from /login" and shows a 500 instead.
      const to = (location: string) => {
        set.status = 302;
        set.headers.location = location;
      };

      if (query.verify)
        return await oauthVerifyResultPage({
          nonce: query.verify,
          code: query.code,
          error: query.error,
          cookie,
        });

      if (query.error) {
        // A failed bind comes from settings; a failed login has no session yet.
        const { upstream } = await deriveUpstream({ request });
        if (upstream.headers[NEW_API_USER])
          return to(`/settings?bind_error=${encodeURIComponent(query.error)}`);
        return to(
          `/login?${new URLSearchParams({ [OAUTH_ERROR_QUERY]: query.error })}`,
        );
      }
      if (!query.code) return to("/login");

      const res = await exchangeOAuthCode({ code: query.code }).catch(
        () => null,
      );
      if (!res?.data || !("success" in res.data) || !res.data.success)
        return to("/login");

      const data = res.data.data;
      if (data.action === "bind") return to("/settings");

      // A code is only good in the browser that started its flow: without this, a
      // code captured from the attacker's own login signed any victim into that account.
      const flow = String(cookie[OAUTH_FLOW_COOKIE]?.value || "");
      cookie[OAUTH_FLOW_COOKIE].set({
        value: "",
        path: "/api/auth/account/oauth",
        maxAge: 0,
      });
      if (!flow || !("state" in data) || data.state !== flow)
        return to("/login");

      // The account has 2FA or a passkey: no session yet, the login form asks for it.
      if (data.action === "login_verification") {
        if (!("flow_token" in data) || typeof data.flow_token !== "string")
          return to("/login");
        cookie[LOGIN_CHALLENGE_COOKIE].set({
          value: JSON.stringify({
            flow_token: data.flow_token,
            methods: "methods" in data ? data.methods : undefined,
          }),
          path: "/",
          maxAge: 5 * 60,
          secure: secureAuthCookies,
          sameSite: "lax",
        });
        return to("/login");
      }

      keepLogoutCookie(cookie, res.headers);
      await setSessionCookies(
        cookie,
        data.user_id,
        data.access_token,
        data.access_expires_at,
      );

      cookie.oauth_complete.set({
        value: "1",
        path: "/",
        sameSite: "lax",
        maxAge: 120,
      });
      const redirectTo = String(cookie[AUTH_REDIRECT_COOKIE]?.value || "");
      if (redirectTo) cookie[AUTH_REDIRECT_COOKIE].remove();
      to(sanitizeRedirectPath(redirectTo) ?? "/dashboard");
    },
    { query: oauthCallbackQuery },
  )

  .delete(
    "/bindings/:binding_type",
    async ({ params, upstream }) =>
      unwrap(await selfClearBinding(params.binding_type, upstream)),
    { params: oauthUnbindParams },
  )

  .get(
    "/verification",
    async ({ query, upstream }) =>
      unwrap(await sendEmailVerification(query, upstream)),
    { query: verificationQuery },
  )

  .get(
    "/reset-password",
    async ({ query, upstream }) =>
      unwrap(await sendPasswordResetEmail(query, upstream)),
    { query: verificationQuery },
  )

  .post(
    "/reset-password/confirm",
    async ({ body, upstream }) => unwrap(await resetPassword(body, upstream)),
    { body: passwordResetBody },
  );
