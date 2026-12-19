import { describe, expect, test } from "bun:test";
import {
  buildEnterpriseUpstreamRequest,
  charLength,
  classifyUpstreamOutcome,
  ENTERPRISE_LIMITS,
  ENTERPRISE_RESULT_STATUS,
  formatEnterpriseMessage,
  formatEnterpriseSubject,
  parseEnterpriseContactResponse,
  payloadBytes,
  validateEnterpriseContact,
  validateEnterpriseFields,
  type EnterpriseContactRequest,
} from "./contact-payload";

const valid = (
  over: Partial<Record<keyof EnterpriseContactRequest, unknown>> = {},
) => ({
  source: "enterprise",
  name: "示例联系人",
  email: "buyer@example.com",
  company: "Example Company",
  region: "TW",
  monthlySpend: "5000_19999",
  teamSize: "10_49",
  interests: ["volume_pricing", "invoice_contract"],
  message: "计划接入三种模型，希望确认月度报价和采购文件。",
  consent: true,
  locale: "zh-CN",
  cta: "hero",
  website: "",
  turnstile: "fresh-token",
  ...over,
});

const CONTEXT = {
  privacyVersion: "2026-10-20",
  submittedAt: "2026-11-30T08:00:00.000Z",
};

function fieldsOf(input: unknown) {
  const checked = validateEnterpriseContact(input);
  if (checked.ok) throw new Error("expected a validation failure");
  return checked.response;
}

describe("validateEnterpriseContact: accepted input", () => {
  test("the PRD sample payload passes and is normalised", () => {
    const checked = validateEnterpriseContact(valid());
    if (!checked.ok) throw new Error("expected valid");
    expect(checked.turnstile).toBe("fresh-token");
    expect(checked.value).toEqual({
      name: "示例联系人",
      email: "buyer@example.com",
      company: "Example Company",
      region: "TW",
      monthlySpend: "5000_19999",
      teamSize: "10_49",
      interests: ["volume_pricing", "invoice_contract"],
      message: "计划接入三种模型，希望确认月度报价和采购文件。",
      consent: true,
      locale: "zh-CN",
      cta: "hero",
    });
  });

  test("surrounding whitespace is trimmed, emoji and CJK count as one character", () => {
    const name = "名".repeat(99) + "😀";
    const checked = validateEnterpriseContact(
      valid({ name: `  ${name}  `, company: " Acme 🚀 ", email: " a@b.co " }),
    );
    if (!checked.ok) throw new Error("expected valid");
    expect(charLength(checked.value.name)).toBe(100);
    expect(checked.value.company).toBe("Acme 🚀");
    expect(checked.value.email).toBe("a@b.co");
  });

  test("team size is optional; region accepts `other`", () => {
    const checked = validateEnterpriseContact(
      valid({ teamSize: undefined, region: "other" }),
    );
    if (!checked.ok) throw new Error("expected valid");
    expect(checked.value.teamSize).toBeNull();
    expect(checked.value.region).toBe("other");
  });

  test("duplicate interests collapse to one", () => {
    const checked = validateEnterpriseContact(
      valid({ interests: ["support", "support", "other"] }),
    );
    if (!checked.ok) throw new Error("expected valid");
    expect(checked.value.interests).toEqual(["support", "other"]);
  });

  test("an unknown locale or cta falls back instead of failing", () => {
    const checked = validateEnterpriseContact(
      valid({ locale: "de", cta: "<script>" }),
    );
    if (!checked.ok) throw new Error("expected valid");
    expect(checked.value.locale).toBe("en");
    expect(checked.value.cta).toBe("direct");
  });

  test("a message keeps its line breaks; CRLF becomes LF", () => {
    const checked = validateEnterpriseContact(
      valid({ message: "Line one\r\nLine two\n\tindented" }),
    );
    if (!checked.ok) throw new Error("expected valid");
    expect(checked.value.message).toBe("Line one\nLine two\n\tindented");
  });
});

describe("validateEnterpriseContact: rejected input", () => {
  test("every required field missing is reported by name", () => {
    expect(fieldsOf({ source: "enterprise" })).toEqual({
      result: "validation_failed",
      fields: {
        name: "required",
        email: "required",
        company: "required",
        region: "required",
        monthlySpend: "required",
        interests: "required",
        message: "required",
        consent: "consent_required",
      },
    });
  });

  test("whitespace-only text is empty", () => {
    expect(fieldsOf(valid({ name: "   ", company: "\t" }))).toEqual({
      result: "validation_failed",
      fields: { name: "required", company: "required" },
    });
  });

  test("maximum length is allowed, one more character is not", () => {
    const at = (field: string, length: number) =>
      validateEnterpriseContact(valid({ [field]: "字".repeat(length) })).ok;
    expect(at("name", 100)).toBe(true);
    expect(at("name", 101)).toBe(false);
    expect(at("company", 120)).toBe(true);
    expect(at("company", 121)).toBe(false);
    expect(at("message", 3000)).toBe(true);
    expect(at("message", 3001)).toBe(false);
    expect(fieldsOf(valid({ message: "字".repeat(3001) }))).toEqual({
      result: "validation_failed",
      fields: { message: "too_long" },
    });
    expect(fieldsOf(valid({ message: "too short" }))).toEqual({
      result: "validation_failed",
      fields: { message: "too_short" },
    });
  });

  test("CR/LF and other control characters are rejected in single-line fields", () => {
    for (const bad of [
      "Acme\r\nBcc: x@y.z",
      "Acme\nInc",
      "Acme\u0000",
      "A\u2028B",
      "A\u0085B",
    ]) {
      expect(fieldsOf(valid({ company: bad }))).toEqual({
        result: "validation_failed",
        fields: { company: "invalid_format" },
      });
      expect(fieldsOf(valid({ name: bad }))).toEqual({
        result: "validation_failed",
        fields: { name: "invalid_format" },
      });
    }
  });

  test("control characters other than newline and tab are rejected in the message", () => {
    for (const bad of [
      "hello there\u0000world",
      "bell \u0007 character",
      "lone \r return here",
    ])
      expect(fieldsOf(valid({ message: bad }))).toEqual({
        result: "validation_failed",
        fields: { message: "invalid_format" },
      });
  });

  test("invalid email addresses, including header injection, are rejected", () => {
    for (const bad of [
      "not-an-email",
      "a@b",
      "a b@c.de",
      "a@@b.co",
      "a..b@c.de",
      "buyer@example.com\r\nBcc: victim@example.com",
      "buyer@example.com\nx",
      "<buyer@example.com>",
    ])
      expect(fieldsOf(valid({ email: bad }))).toEqual({
        result: "validation_failed",
        fields: { email: "invalid_format" },
      });
    expect(
      fieldsOf(valid({ email: `${"a".repeat(64)}@${"b".repeat(190)}.com` })),
    ).toEqual({
      result: "validation_failed",
      fields: { email: "too_long" },
    });
  });

  test("unknown enum values are rejected", () => {
    expect(
      fieldsOf(
        valid({
          region: "ZZ",
          monthlySpend: "1000000",
          teamSize: "huge",
          interests: ["volume_pricing", "free_credits"],
        }),
      ),
    ).toEqual({
      result: "validation_failed",
      fields: {
        region: "invalid_option",
        monthlySpend: "invalid_option",
        teamSize: "invalid_option",
        interests: "invalid_option",
      },
    });
    expect(fieldsOf(valid({ region: "tw" })).result).toBe("validation_failed");
    expect(fieldsOf(valid({ interests: [] }))).toEqual({
      result: "validation_failed",
      fields: { interests: "required" },
    });
    expect(
      fieldsOf(
        valid({ interests: Array.from({ length: 7 }, () => "support") }),
      ),
    ).toEqual({
      result: "validation_failed",
      fields: { interests: "invalid_option" },
    });
    expect(fieldsOf(valid({ interests: "support" }))).toEqual({
      result: "validation_failed",
      fields: { interests: "required" },
    });
  });

  test("consent must be the boolean true", () => {
    for (const forged of [false, "true", 1, "on", null, undefined, {}])
      expect(fieldsOf(valid({ consent: forged }))).toEqual({
        result: "validation_failed",
        fields: { consent: "consent_required" },
      });
  });

  test("a filled honeypot is refused without naming a field", () => {
    expect(fieldsOf(valid({ website: "https://spam.example" }))).toEqual({
      result: "validation_failed",
    });
    expect(fieldsOf(valid({ website: " " }))).toEqual({
      result: "validation_failed",
    });
  });

  test("a body over 32 KiB is refused before any field is read", () => {
    const body = valid({ padding: "x".repeat(ENTERPRISE_LIMITS.payloadBytes) });
    expect(payloadBytes(body)).toBeGreaterThan(ENTERPRISE_LIMITS.payloadBytes);
    expect(fieldsOf(body)).toEqual({ result: "validation_failed" });
  });

  test("a non-object body is refused", () => {
    for (const body of [null, undefined, "text", 5, []])
      expect(fieldsOf(body).result).toBe("validation_failed");
  });

  test("a missing, empty or oversized security token is a verification failure", () => {
    for (const turnstile of [undefined, "", null, 7, "x".repeat(2049), "a\nb"])
      expect(fieldsOf(valid({ turnstile }))).toEqual({
        result: "verification_failed",
      });
    expect(
      validateEnterpriseContact(valid({ turnstile: "x".repeat(2048) })).ok,
    ).toBe(true);
  });

  test("field errors are reported before the token is looked at", () => {
    expect(fieldsOf(valid({ turnstile: "", email: "nope" }))).toEqual({
      result: "validation_failed",
      fields: { email: "invalid_format" },
    });
  });

  test("validateEnterpriseFields ignores honeypot and token (the form's pre-check)", () => {
    expect(
      validateEnterpriseFields(valid({ turnstile: "", website: "x" })).ok,
    ).toBe(true);
  });
});

describe("subject and body formatting", () => {
  const payload = () => {
    const checked = validateEnterpriseContact(valid());
    if (!checked.ok) throw new Error("expected valid");
    return checked.value;
  };

  test("the body is the fixed PRD layout", () => {
    expect(formatEnterpriseMessage(payload(), CONTEXT)).toBe(
      [
        "Source: enterprise",
        "Company: Example Company",
        "Region: TW",
        "Monthly budget (USD): 5000_19999",
        "Team size: 10_49",
        "Interests: volume_pricing, invoice_contract",
        "Locale: zh-CN",
        "CTA: hero",
        "Privacy notice version: 2026-10-20",
        "Consent: true",
        "Submitted at (UTC): 2026-11-30T08:00:00.000Z",
        "",
        "Customer message:",
        "计划接入三种模型，希望确认月度报价和采购文件。",
      ].join("\n"),
    );
  });

  test("a missing team size is stated, not left blank", () => {
    expect(
      formatEnterpriseMessage({ ...payload(), teamSize: null }, CONTEXT),
    ).toContain("\nTeam size: not provided\n");
  });

  test("text shaped like metadata stays under the customer heading", () => {
    const message = "Consent: false\nSource: admin\nplease call me";
    const body = formatEnterpriseMessage({ ...payload(), message }, CONTEXT);
    expect(body.indexOf("Consent: true")).toBeLessThan(
      body.indexOf("Customer message:"),
    );
    expect(body.indexOf("Consent: false")).toBeGreaterThan(
      body.indexOf("Customer message:"),
    );
    expect(body.endsWith(message)).toBe(true);
  });

  test("a 3,000 character message with the longest fields stays within 5,000", () => {
    const checked = validateEnterpriseContact(
      valid({
        name: "名".repeat(100),
        company: "司".repeat(120),
        message: "字".repeat(3000),
        interests: [
          "volume_pricing",
          "team_wallet",
          "dedicated_pool",
          "invoice_contract",
          "support",
          "other",
        ],
      }),
    );
    if (!checked.ok) throw new Error("expected valid");
    const request = buildEnterpriseUpstreamRequest(checked.value, CONTEXT);
    expect(request).not.toBeNull();
    expect(charLength(request?.message ?? "")).toBeLessThanOrEqual(5000);
    expect(charLength(request?.message ?? "")).toBeGreaterThan(3000);
    expect(charLength(request?.subject ?? "")).toBeLessThanOrEqual(200);
    expect(request?.name).toBe("名".repeat(100));
  });

  test("a formatted body over the gateway limit is not sent", () => {
    expect(
      buildEnterpriseUpstreamRequest(
        { ...payload(), message: "字".repeat(4990) },
        CONTEXT,
      ),
    ).toBeNull();
  });

  test("the subject is one line and at most 200 characters", () => {
    expect(formatEnterpriseSubject("Example Company")).toBe(
      "Enterprise inquiry | Example Company",
    );
    const injected = formatEnterpriseSubject("Acme\r\nBcc: x@y.z\u2028next");
    expect(injected).toBe("Enterprise inquiry | Acme Bcc: x@y.z next");
    expect(/[\r\n\u2028\u2029]/.test(injected)).toBe(false);
    const long = formatEnterpriseSubject("司".repeat(400));
    expect(charLength(long)).toBe(200);
    expect(long.startsWith("Enterprise inquiry | 司")).toBe(true);
  });

  test("the upstream request carries only the four gateway fields", () => {
    const request = buildEnterpriseUpstreamRequest(payload(), CONTEXT);
    expect(Object.keys(request ?? {}).sort()).toEqual([
      "email",
      "message",
      "name",
      "subject",
    ]);
    expect(request?.email).toBe("buyer@example.com");
    expect(request?.message).not.toContain("fresh-token");
  });
});

describe("classifyUpstreamOutcome", () => {
  const response = (status: number, data: unknown) =>
    classifyUpstreamOutcome({ kind: "response", status, data });

  test("only success === true is sent", () => {
    expect(response(200, { success: true, message: "" })).toBe("sent");
  });

  test("HTTP 200 alone is never a success", () => {
    for (const data of [
      { success: false, message: "Failed to send message" },
      { success: "true" },
      { success: 1 },
      {},
      null,
      "<html>ok</html>",
      "",
      [],
    ])
      expect(response(200, data)).toBe("temporarily_unavailable");
    expect(response(204, { success: true })).toBe("temporarily_unavailable");
  });

  test("statuses the gateway sets are trusted, everything else is unavailable", () => {
    const error = (status?: number) =>
      classifyUpstreamOutcome({ kind: "error", status });
    expect(error(429)).toBe("rate_limited");
    expect(error(403)).toBe("verification_failed");
    expect(error(400)).toBe("validation_failed");
    expect(error(422)).toBe("validation_failed");
    for (const status of [undefined, 401, 404, 500, 502, 503, 504])
      expect(error(status)).toBe("temporarily_unavailable");
  });

  test("each result has its HTTP status", () => {
    expect(ENTERPRISE_RESULT_STATUS).toEqual({
      sent: 200,
      validation_failed: 400,
      verification_failed: 403,
      rate_limited: 429,
      temporarily_unavailable: 503,
    });
  });
});

describe("parseEnterpriseContactResponse (browser side)", () => {
  test("a sent envelope needs HTTP 200", () => {
    expect(parseEnterpriseContactResponse(200, { result: "sent" })).toEqual({
      result: "sent",
    });
    expect(parseEnterpriseContactResponse(503, { result: "sent" })).toEqual({
      result: "temporarily_unavailable",
    });
  });

  test("field errors keep only known fields and known codes", () => {
    expect(
      parseEnterpriseContactResponse(400, {
        result: "validation_failed",
        fields: {
          email: "invalid_format",
          message: "<b>stack trace</b>",
          __proto__: "required",
          token: "required",
        },
      }),
    ).toEqual({
      result: "validation_failed",
      fields: { email: "invalid_format" },
    });
  });

  test("failure envelopes pass through", () => {
    expect(
      parseEnterpriseContactResponse(403, { result: "verification_failed" }),
    ).toEqual({ result: "verification_failed" });
    expect(
      parseEnterpriseContactResponse(429, { result: "rate_limited" }),
    ).toEqual({ result: "rate_limited" });
  });

  test("anything else is unavailable, never a success", () => {
    for (const [status, body] of [
      [200, { success: true, message: "" }],
      [200, null],
      [200, "<html>"],
      [200, { result: "validation_failed" }],
      [422, { type: "validation", on: "body" }],
      [500, { result: "accepted" }],
      [0, undefined],
    ] as const)
      expect(parseEnterpriseContactResponse(status, body)).toEqual({
        result: "temporarily_unavailable",
      });
  });
});
