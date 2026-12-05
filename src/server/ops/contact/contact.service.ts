import { LEGAL_REGISTRY } from "@/i18n/registry";
import { UpstreamError } from "@/lib/custom-fetch";
import {
  buildEnterpriseUpstreamRequest,
  classifyUpstreamOutcome,
  validateEnterpriseContact,
  type EnterpriseContactResponse,
  type EnterpriseUpstreamRequest,
} from "@/lib/enterprise/contact-payload";
import { dayjs } from "@/lib/utils/format/date";

/** The gateway call, injected so the flow is testable without a network. */
export type ContactSender = (
  request: EnterpriseUpstreamRequest,
  turnstile: string,
) => Promise<{ status: number; data: unknown }>;

/** The published privacy policy revision a visitor consented under. */
export function privacyNoticeVersion(): string {
  const privacy: { date: string; updated?: string } | undefined =
    LEGAL_REGISTRY.find((entry) => entry.slug === "legal/privacy");
  if (!privacy) throw new Error("LEGAL_REGISTRY has no legal/privacy entry");
  return privacy.updated ?? privacy.date;
}

/**
 * Enterprise inquiry: validate, fold the fields into the gateway's existing
 * contact message, send once, and report one of five stable results.
 *
 * Nothing is logged here: the body is personal data and the token is a
 * credential. No retry either, since a retry after a slow success would mail
 * the operator twice.
 */
export async function submitEnterpriseInquiry(
  body: unknown,
  send: ContactSender,
  submittedAt: string = dayjs.utc().toISOString(),
): Promise<EnterpriseContactResponse> {
  const checked = validateEnterpriseContact(body);
  if (!checked.ok) return checked.response;

  const request = buildEnterpriseUpstreamRequest(checked.value, {
    privacyVersion: privacyNoticeVersion(),
    submittedAt,
  });
  if (!request)
    return { result: "validation_failed", fields: { message: "too_long" } };

  const result = classifyUpstreamOutcome(
    await send(request, checked.turnstile).then(
      (response) => ({
        kind: "response" as const,
        status: response.status,
        data: response.data,
      }),
      // A timeout, a refused connection, a non-JSON error page: the status is
      // all that is kept, never the upstream message or stack.
      (error: unknown) => ({
        kind: "error" as const,
        status: error instanceof UpstreamError ? error.status : undefined,
      }),
    ),
  );
  return { result };
}
