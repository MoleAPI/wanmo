import { Type as t, type Static } from "@sinclair/typebox/type";
import { isEnterpriseRegion } from "./regions";

/**
 * Enterprise inquiry: validation, the fixed plain-text mail body and the
 * stable result envelope. Pure, no secrets and no I/O, shared by the form
 * (pre-submit checks) and the contact route (the authority).
 *
 * The gateway's contact endpoint only knows name / email / subject / message,
 * so every enterprise field is folded into `message` in a fixed order.
 */

export const ENTERPRISE_SOURCE = "enterprise";

export const enterpriseMonthlySpend = t.Union([
  t.Literal("under_1000"),
  t.Literal("1000_4999"),
  t.Literal("5000_19999"),
  t.Literal("20000_plus"),
  t.Literal("unsure"),
]);
export type EnterpriseMonthlySpend = Static<typeof enterpriseMonthlySpend>;

export const enterpriseTeamSize = t.Union([
  t.Literal("1_9"),
  t.Literal("10_49"),
  t.Literal("50_199"),
  t.Literal("200_plus"),
  t.Literal("unsure"),
]);
export type EnterpriseTeamSize = Static<typeof enterpriseTeamSize>;

export const enterpriseInterest = t.Union([
  t.Literal("volume_pricing"),
  t.Literal("team_wallet"),
  t.Literal("dedicated_pool"),
  t.Literal("invoice_contract"),
  t.Literal("support"),
  t.Literal("other"),
]);
export type EnterpriseInterest = Static<typeof enterpriseInterest>;

export const enterpriseCta = t.Union([
  t.Literal("hero"),
  t.Literal("pricing"),
  t.Literal("scale"),
  t.Literal("teams"),
  t.Literal("footer"),
  t.Literal("direct"),
]);
export type EnterpriseCta = Static<typeof enterpriseCta>;

export const enterpriseInquiryLocale = t.Union([
  t.Literal("en"),
  t.Literal("zh-CN"),
]);
export type EnterpriseInquiryLocale = Static<typeof enterpriseInquiryLocale>;

export const enterpriseContactResult = t.Union([
  t.Literal("sent"),
  t.Literal("validation_failed"),
  t.Literal("verification_failed"),
  t.Literal("rate_limited"),
  t.Literal("temporarily_unavailable"),
]);
export type EnterpriseContactResult = Static<typeof enterpriseContactResult>;

export const enterpriseFieldError = t.Union([
  t.Literal("required"),
  t.Literal("invalid_format"),
  t.Literal("too_long"),
  t.Literal("too_short"),
  t.Literal("invalid_option"),
  t.Literal("consent_required"),
]);
export type EnterpriseFieldError = Static<typeof enterpriseFieldError>;

const literals = <T extends string>(union: {
  anyOf: { const: T }[];
}): readonly T[] => union.anyOf.map((member) => member.const);

export const ENTERPRISE_MONTHLY_SPEND = literals(enterpriseMonthlySpend);
export const ENTERPRISE_TEAM_SIZES = literals(enterpriseTeamSize);
export const ENTERPRISE_INTERESTS = literals(enterpriseInterest);
export const ENTERPRISE_CTAS = literals(enterpriseCta);
export const ENTERPRISE_INQUIRY_LOCALES = literals(enterpriseInquiryLocale);
export const ENTERPRISE_CONTACT_RESULTS = literals(enterpriseContactResult);
const FIELD_ERRORS = literals(enterpriseFieldError);

/** Fields a visitor can get wrong, in the order the form shows them. */
export const ENTERPRISE_FIELDS = [
  "name",
  "email",
  "company",
  "region",
  "monthlySpend",
  "teamSize",
  "interests",
  "message",
  "consent",
] as const;
export type EnterpriseField = (typeof ENTERPRISE_FIELDS)[number];
export type EnterpriseFieldErrors = Partial<
  Record<EnterpriseField, EnterpriseFieldError>
>;

export const ENTERPRISE_LIMITS = {
  name: 100,
  email: 254,
  company: 120,
  messageMin: 10,
  messageMax: 3000,
  interestsMax: 6,
  turnstileMax: 2048,
  subjectMax: 200,
  /** The gateway's ContactRequest.message ceiling, re-checked after formatting. */
  formattedMax: 5000,
  /** UTF-8 bytes of the whole request body. */
  payloadBytes: 32 * 1024,
} as const;

export type EnterpriseContactPayload = {
  name: string;
  email: string;
  company: string;
  region: string;
  monthlySpend: EnterpriseMonthlySpend;
  teamSize: EnterpriseTeamSize | null;
  interests: EnterpriseInterest[];
  message: string;
  consent: true;
  locale: EnterpriseInquiryLocale;
  cta: EnterpriseCta;
};

/** What the browser posts. The route treats every field as untrusted. */
export type EnterpriseContactRequest = {
  source: typeof ENTERPRISE_SOURCE;
  name: string;
  email: string;
  company: string;
  region: string;
  monthlySpend: string;
  teamSize?: string;
  interests: string[];
  message: string;
  consent: boolean;
  locale: string;
  cta: string;
  website: string;
  turnstile: string;
};

export type EnterpriseContactResponse =
  | { result: "sent" }
  | { result: "validation_failed"; fields?: EnterpriseFieldErrors }
  | { result: "verification_failed" }
  | { result: "rate_limited" }
  | { result: "temporarily_unavailable" };

export const ENTERPRISE_RESULT_STATUS: Record<EnterpriseContactResult, number> =
  {
    sent: 200,
    validation_failed: 400,
    verification_failed: 403,
    rate_limited: 429,
    temporarily_unavailable: 503,
  };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function oneOf<T extends string>(
  options: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && options.some((o) => o === value);
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

/** Length in Unicode characters (code points), not UTF-16 units. */
export function charLength(value: string): number {
  return Array.from(value).length;
}

// C0, DEL, C1 and the Unicode line / paragraph separators. A mail header or a
// fixed-format body must never carry one.
function isControl(code: number): boolean {
  return (
    code <= 0x1f ||
    (code >= 0x7f && code <= 0x9f) ||
    code === 0x2028 ||
    code === 0x2029
  );
}

export function hasControlChars(
  value: string,
  allowNewlineAndTab = false,
): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (allowNewlineAndTab && (code === 0x0a || code === 0x09)) continue;
    if (isControl(code)) return true;
  }
  return false;
}

// One @, a dotted domain, no whitespace or mail-header punctuation. The
// gateway validates the address again; this only has to be a strict subset.
const EMAIL_RE =
  /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

export function isValidEmail(value: string): boolean {
  return (
    !hasControlChars(value) &&
    charLength(value) <= ENTERPRISE_LIMITS.email &&
    EMAIL_RE.test(value) &&
    !value.includes("..")
  );
}

function checkText(
  raw: unknown,
  max: number,
): { value: string; error?: EnterpriseFieldError } {
  if (typeof raw !== "string") return { value: "", error: "required" };
  const value = raw.trim();
  if (!value) return { value, error: "required" };
  if (hasControlChars(value)) return { value, error: "invalid_format" };
  if (charLength(value) > max) return { value, error: "too_long" };
  return { value };
}

/**
 * Field checks only: no honeypot, no size cap, no security token. The form
 * runs this before submitting; the route runs it again and is the authority.
 */
export function validateEnterpriseFields(
  input: unknown,
):
  | { ok: true; value: EnterpriseContactPayload }
  | { ok: false; fields: EnterpriseFieldErrors } {
  const body = isRecord(input) ? input : {};
  const fields: EnterpriseFieldErrors = {};

  const name = checkText(body.name, ENTERPRISE_LIMITS.name);
  if (name.error) fields.name = name.error;

  let email = "";
  if (typeof body.email !== "string" || !body.email.trim()) {
    fields.email = "required";
  } else {
    email = body.email.trim();
    if (charLength(email) > ENTERPRISE_LIMITS.email) fields.email = "too_long";
    else if (!isValidEmail(email)) fields.email = "invalid_format";
  }

  const company = checkText(body.company, ENTERPRISE_LIMITS.company);
  if (company.error) fields.company = company.error;

  const region = isEnterpriseRegion(body.region) ? body.region : null;
  if (!region)
    fields.region = isBlank(body.region) ? "required" : "invalid_option";

  const monthlySpend = oneOf(ENTERPRISE_MONTHLY_SPEND, body.monthlySpend)
    ? body.monthlySpend
    : null;
  if (!monthlySpend)
    fields.monthlySpend = isBlank(body.monthlySpend)
      ? "required"
      : "invalid_option";

  // Optional, but a value that is sent must be one of ours.
  const teamSize = oneOf(ENTERPRISE_TEAM_SIZES, body.teamSize)
    ? body.teamSize
    : null;
  if (!teamSize && !isBlank(body.teamSize)) fields.teamSize = "invalid_option";

  const interests: EnterpriseInterest[] = [];
  if (!Array.isArray(body.interests) || body.interests.length === 0) {
    fields.interests = "required";
  } else if (body.interests.length > ENTERPRISE_LIMITS.interestsMax) {
    fields.interests = "invalid_option";
  } else {
    for (const item of body.interests) {
      if (!oneOf(ENTERPRISE_INTERESTS, item)) {
        fields.interests = "invalid_option";
        break;
      }
      if (!interests.includes(item)) interests.push(item);
    }
  }

  let message = "";
  if (typeof body.message !== "string" || !body.message.trim()) {
    fields.message = "required";
  } else {
    // A textarea posts CRLF over a plain form; the body format uses LF.
    message = body.message.replace(/\r\n/g, "\n").trim();
    const length = charLength(message);
    if (hasControlChars(message, true)) fields.message = "invalid_format";
    else if (length < ENTERPRISE_LIMITS.messageMin)
      fields.message = "too_short";
    else if (length > ENTERPRISE_LIMITS.messageMax) fields.message = "too_long";
  }

  // Only the boolean `true` is consent: "true", 1 or "on" are not.
  if (body.consent !== true) fields.consent = "consent_required";

  if (Object.keys(fields).length > 0 || !region || !monthlySpend)
    return { ok: false, fields };

  return {
    ok: true,
    value: {
      name: name.value,
      email,
      company: company.value,
      region,
      monthlySpend,
      teamSize,
      interests,
      message,
      consent: true,
      // The page is real copy in these two locales only; every other locale
      // serves the English page, so that is the language the visitor read.
      locale: oneOf(ENTERPRISE_INQUIRY_LOCALES, body.locale)
        ? body.locale
        : "en",
      cta: oneOf(ENTERPRISE_CTAS, body.cta) ? body.cta : "direct",
    },
  };
}

export function payloadBytes(input: unknown): number {
  return new TextEncoder().encode(JSON.stringify(input) ?? "").length;
}

export type EnterpriseValidation =
  | { ok: true; value: EnterpriseContactPayload; turnstile: string }
  | { ok: false; response: EnterpriseContactResponse };

/**
 * The route's gate, cheapest check first: size, honeypot, fields, then the
 * presence of a security token. Nothing here calls the network.
 */
export function validateEnterpriseContact(
  input: unknown,
): EnterpriseValidation {
  if (!isRecord(input) || payloadBytes(input) > ENTERPRISE_LIMITS.payloadBytes)
    return { ok: false, response: { result: "validation_failed" } };

  // The hidden field stays empty for a person. No field is named in the
  // answer, so a bot learns nothing about why it was refused.
  if (input.website !== undefined && input.website !== "")
    return { ok: false, response: { result: "validation_failed" } };

  const checked = validateEnterpriseFields(input);
  if (!checked.ok)
    return {
      ok: false,
      response: { result: "validation_failed", fields: checked.fields },
    };

  const turnstile = input.turnstile;
  if (
    typeof turnstile !== "string" ||
    turnstile.length === 0 ||
    turnstile.length > ENTERPRISE_LIMITS.turnstileMax ||
    hasControlChars(turnstile)
  )
    return { ok: false, response: { result: "verification_failed" } };

  return { ok: true, value: checked.value, turnstile };
}

function truncateChars(value: string, max: number): string {
  return charLength(value) <= max ? value : [...value].slice(0, max).join("");
}

/** `Enterprise inquiry | <company>`, one line, at most 200 characters. */
export function formatEnterpriseSubject(company: string): string {
  let clean = "";
  for (const char of company)
    clean += isControl(char.codePointAt(0) ?? 0) ? " " : char;
  return truncateChars(
    `Enterprise inquiry | ${clean.replace(/\s+/g, " ").trim()}`,
    ENTERPRISE_LIMITS.subjectMax,
  );
}

/**
 * The mail body: fixed metadata lines first, the visitor's text last under
 * its own heading, so nothing they write can pose as a metadata line above it.
 */
export function formatEnterpriseMessage(
  payload: EnterpriseContactPayload,
  context: { privacyVersion: string; submittedAt: string },
): string {
  return [
    `Source: ${ENTERPRISE_SOURCE}`,
    `Company: ${payload.company}`,
    `Region: ${payload.region}`,
    `Monthly budget (USD): ${payload.monthlySpend}`,
    `Team size: ${payload.teamSize ?? "not provided"}`,
    `Interests: ${payload.interests.join(", ")}`,
    `Locale: ${payload.locale}`,
    `CTA: ${payload.cta}`,
    `Privacy notice version: ${context.privacyVersion}`,
    `Consent: ${String(payload.consent)}`,
    `Submitted at (UTC): ${context.submittedAt}`,
    "",
    "Customer message:",
    payload.message,
  ].join("\n");
}

export type EnterpriseUpstreamRequest = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

/** The gateway ContactRequest for a validated inquiry, or null when the
 *  formatted body would exceed the gateway's own message limit. */
export function buildEnterpriseUpstreamRequest(
  payload: EnterpriseContactPayload,
  context: { privacyVersion: string; submittedAt: string },
): EnterpriseUpstreamRequest | null {
  const message = formatEnterpriseMessage(payload, context);
  if (charLength(message) > ENTERPRISE_LIMITS.formattedMax) return null;
  return {
    name: payload.name,
    email: payload.email,
    subject: formatEnterpriseSubject(payload.company),
    message,
  };
}

/**
 * What the gateway call amounted to. The gateway answers HTTP 200 with
 * `success: false` for a failed challenge, a failed send and a missing
 * mailbox alike, so only `success === true` is "sent"; a status it does set
 * (403, 429) is trusted, and everything else is "temporarily unavailable".
 * The error text is never read: wording is not a contract.
 */
export function classifyUpstreamOutcome(
  outcome:
    | { kind: "response"; status: number; data: unknown }
    | { kind: "error"; status?: number },
): EnterpriseContactResult {
  if (outcome.kind === "response") {
    return outcome.status === 200 &&
      isRecord(outcome.data) &&
      outcome.data.success === true
      ? "sent"
      : "temporarily_unavailable";
  }
  if (outcome.status === 429) return "rate_limited";
  if (outcome.status === 403) return "verification_failed";
  if (outcome.status === 400 || outcome.status === 422)
    return "validation_failed";
  return "temporarily_unavailable";
}

/**
 * The browser's reading of the route's answer. Anything that is not exactly
 * one of our envelopes (a proxy error page, an empty body, a schema error) is
 * "temporarily unavailable", never a success.
 */
export function parseEnterpriseContactResponse(
  status: number,
  body: unknown,
): EnterpriseContactResponse {
  if (!isRecord(body) || !oneOf(ENTERPRISE_CONTACT_RESULTS, body.result))
    return { result: "temporarily_unavailable" };
  const result = body.result;
  if (result === "sent")
    return status === 200
      ? { result: "sent" }
      : { result: "temporarily_unavailable" };
  if (status === 200) return { result: "temporarily_unavailable" };
  if (result !== "validation_failed") return { result };
  const fields: EnterpriseFieldErrors = {};
  if (isRecord(body.fields))
    for (const field of ENTERPRISE_FIELDS) {
      const code = body.fields[field];
      if (oneOf(FIELD_ERRORS, code)) fields[field] = code;
    }
  return { result, fields };
}
