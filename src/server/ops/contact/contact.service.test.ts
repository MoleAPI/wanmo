import { contactBody, contactRouteBody } from "@/lib/api/typebox/common";
import { UpstreamError } from "@/lib/custom-fetch";
import { Value } from "@sinclair/typebox/value";
import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import {
  privacyNoticeVersion,
  submitEnterpriseInquiry,
  type ContactSender,
} from "./contact.service";

const inquiry = (over: Record<string, unknown> = {}) => ({
  source: "enterprise",
  name: "Avery Buyer",
  email: "buyer@example.com",
  company: "Example Company",
  region: "TW",
  monthlySpend: "5000_19999",
  interests: ["volume_pricing"],
  message: "We plan to use three models and need a monthly quote.",
  consent: true,
  locale: "en",
  cta: "pricing",
  website: "",
  turnstile: "fresh-token",
  ...over,
});

const SUBMITTED_AT = "2026-11-30T08:00:00.000Z";

function recorder(answer: () => ReturnType<ContactSender>) {
  const calls: Parameters<ContactSender>[] = [];
  const send: ContactSender = (...args) => {
    calls.push(args);
    return answer();
  };
  return { calls, send };
}

const ok = () =>
  Promise.resolve({ status: 200, data: { success: true, message: "" } });

describe("submitEnterpriseInquiry", () => {
  test("a valid inquiry is sent once as a plain gateway contact message", async () => {
    const { calls, send } = recorder(ok);
    expect(
      await submitEnterpriseInquiry(inquiry(), send, SUBMITTED_AT),
    ).toEqual({
      result: "sent",
    });
    expect(calls).toHaveLength(1);
    const [request, turnstile] = calls[0];
    expect(turnstile).toBe("fresh-token");
    expect(request.name).toBe("Avery Buyer");
    expect(request.email).toBe("buyer@example.com");
    expect(request.subject).toBe("Enterprise inquiry | Example Company");
    expect(request.message).toContain("Source: enterprise\n");
    expect(request.message).toContain("CTA: pricing\n");
    expect(request.message).toContain(
      `Privacy notice version: ${privacyNoticeVersion()}\n`,
    );
    expect(request.message).toContain(`Submitted at (UTC): ${SUBMITTED_AT}\n`);
    expect(request.message).not.toContain("fresh-token");
  });

  test("the privacy notice version is the registry's published date", () => {
    expect(privacyNoticeVersion()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("invalid input never reaches the gateway", async () => {
    const { calls, send } = recorder(ok);
    expect(
      await submitEnterpriseInquiry(
        inquiry({ email: "nope", consent: false }),
        send,
      ),
    ).toEqual({
      result: "validation_failed",
      fields: { email: "invalid_format", consent: "consent_required" },
    });
    expect(
      await submitEnterpriseInquiry(inquiry({ website: "bot" }), send),
    ).toEqual({
      result: "validation_failed",
    });
    expect(
      await submitEnterpriseInquiry(inquiry({ turnstile: "" }), send),
    ).toEqual({
      result: "verification_failed",
    });
    expect(calls).toHaveLength(0);
  });

  test("HTTP 200 with success=false is not a success", async () => {
    const { send } = recorder(() =>
      Promise.resolve({
        status: 200,
        data: {
          success: false,
          message: "Failed to send message, please try again later",
        },
      }),
    );
    expect(await submitEnterpriseInquiry(inquiry(), send)).toEqual({
      result: "temporarily_unavailable",
    });
  });

  test("a non-JSON 200 is not a success", async () => {
    const { send } = recorder(() =>
      Promise.resolve({ status: 200, data: "<html>Just a moment...</html>" }),
    );
    expect(await submitEnterpriseInquiry(inquiry(), send)).toEqual({
      result: "temporarily_unavailable",
    });
  });

  test("upstream statuses map to stable results and leak nothing", async () => {
    const cases = [
      [429, "rate_limited"],
      [403, "verification_failed"],
      [400, "validation_failed"],
      [500, "temporarily_unavailable"],
      [502, "temporarily_unavailable"],
    ] as const;
    for (const [status, result] of cases) {
      const { send } = recorder(() =>
        Promise.reject(
          new UpstreamError(
            status,
            { message: "panic: secret=abc at controller/contact.go:42" },
            new Headers(),
          ),
        ),
      );
      const response = await submitEnterpriseInquiry(inquiry(), send);
      expect(response).toEqual({ result });
      expect(JSON.stringify(response)).not.toContain("secret");
    }
  });

  test("a timeout or network error is temporarily unavailable", async () => {
    const { send } = recorder(() =>
      Promise.reject(
        new DOMException("The operation timed out.", "TimeoutError"),
      ),
    );
    expect(await submitEnterpriseInquiry(inquiry(), send)).toEqual({
      result: "temporarily_unavailable",
    });
  });
});

describe("contact route body: the plain contact form is unchanged", () => {
  const plain = {
    name: "Avery",
    email: "avery@example.com",
    subject: "Hello",
    message: "A question about my account.",
    turnstile: "token",
  };

  test("the plain body still validates, with and without a token", () => {
    expect(Value.Check(contactRouteBody, plain)).toBe(true);
    const { turnstile: _turnstile, ...withoutToken } = plain;
    expect(Value.Check(contactRouteBody, withoutToken)).toBe(true);
    expect(Value.Check(contactBody, plain)).toBe(true);
  });

  test("the plain limits still apply", () => {
    expect(Value.Check(contactRouteBody, { ...plain, message: "short" })).toBe(
      false,
    );
    expect(
      Value.Check(contactRouteBody, { ...plain, name: "n".repeat(101) }),
    ).toBe(false);
    expect(Value.Check(contactRouteBody, { name: "only a name" })).toBe(false);
  });

  // The same branching the real route does, on a throwaway app: what matters
  // is which branch a body lands in and that Elysia keeps the fields.
  const app = new Elysia().post(
    "/",
    ({ body }) =>
      "source" in body
        ? { branch: "enterprise", body }
        : { branch: "plain", body },
    { body: contactRouteBody },
  );
  const post = async (body: unknown) => {
    const response = await app.handle(
      new Request("http://localhost/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    return { status: response.status, json: await response.json() };
  };

  test("a plain body takes the plain branch with its fields intact", async () => {
    expect(await post(plain)).toEqual({
      status: 200,
      json: { branch: "plain", body: plain },
    });
  });

  test("an enterprise body takes the enterprise branch and keeps every field", async () => {
    const body = inquiry();
    expect(await post(body)).toEqual({
      status: 200,
      json: { branch: "enterprise", body },
    });
  });

  test("an enterprise body with wrong field types still reaches our validator", async () => {
    const body = { source: "enterprise", consent: "yes", interests: "all" };
    const { status, json } = await post(body);
    expect(status).toBe(200);
    expect(json.branch).toBe("enterprise");
  });

  test("a body that is neither shape is refused by the schema", async () => {
    expect((await post({ source: "partner", name: "x" })).status).toBe(422);
  });
});
