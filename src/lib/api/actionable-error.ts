export function errorAction(error: {
  message: string;
  code?: string | null;
  status?: number | null;
}) {
  const info = error.code || error.message;
  const status =
    error.status ??
    Number(info.match(/(?:^\s*|\bHTTP\s*)(401|402|429|503)\b/i)?.[1]);
  if (
    /registration_ip_limit|registration_limit|registration limit for this IP|同一?\s*IP.*注册|注册.*IP/i.test(
      info,
    )
  )
    return {
      category: "ip_limit",
      message: "STARTER.IP",
      href: "/login",
      label: "BLOG_ENGAGE.LOGIN",
    } as const;
  if (/registration_closed/i.test(info))
    return {
      category: "registration_closed",
      message: "AUTH.WAITLIST.JOIN",
      href: "/register",
      label: "AUTH.WAITLIST.JOIN",
    } as const;
  if (/email_verification_(required|invalid)/i.test(info))
    return {
      category: "email_verification",
      message: "AUTH.FORM.VERIFICATION_CODE_PLACEHOLDER",
      href: "/register",
      label: "AUTH.VERIFICATION.RESEND",
    } as const;
  if (/turnstile_failed/i.test(info))
    return {
      category: "turnstile",
      message: "ENTERPRISE.CONTACT.VERIFICATION_FAILED",
      href: "/register",
      label: "AUTH.REGISTER.TITLE",
    } as const;
  if (
    /invalid_api_key|token_expired$|token_disabled/i.test(info) &&
    !/^AUTH_/i.test(info)
  )
    return {
      category: "invalid_key",
      message: "MODEL_API_TEST.UNAUTHORIZED",
      href: "/token",
      label: "TOKEN.TABLE.KEY",
    } as const;
  if (
    status === 401 ||
    status === 419 ||
    /auth_token_expired|auth_session_revoked|auth_unauthorized/i.test(info)
  )
    return {
      category: "unauthorized",
      message: "STARTER.LOGIN",
      href: "/login",
      label: "BLOG_ENGAGE.LOGIN",
    } as const;
  if (
    status === 402 ||
    /token_quota_exhausted|pre_consume_token_quota_failed/i.test(info)
  )
    return {
      category: "token_quota",
      message: "MODEL_API_TEST.UNAUTHORIZED",
      href: "/token",
      label: "TOKEN.TABLE.KEY",
    } as const;
  if (
    /insufficient[_ ](?:user[_ ])?(?:quota|balance|credit)|quota_exceeded|余额不足|额度不足|配额不足|预扣费失败/i.test(
      info,
    )
  )
    return {
      category: "insufficient_balance",
      message: "STARTER.CREDIT",
      href: "/billing",
      label: "SIDEBAR.BILLING",
    } as const;
  if (
    status === 429 ||
    /rate_limit|user_(rpm|tpm|concurrency)_exceeded|too many requests|请求过于频繁/i.test(
      info,
    )
  )
    return {
      category: "rate_limit",
      message: "ERRORS.RATE_LIMITED",
      href: "/status",
      label: "LOGS.TASK.DETAILS",
    } as const;
  if (
    status === 503 ||
    /upstream_unavailable|get_channel_failed|no[_ ](?:available[_ ])?(?:channel|route)|model_not_found|model_price_error|无可用|没有可用/i.test(
      info,
    )
  )
    return {
      category: "upstream_unavailable",
      message: "STARTER.ROUTE",
      href: "/models",
      label: "MODELS.COMPARE.SELECT_MODEL",
    } as const;
}
