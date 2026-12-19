import { contactRouteBody } from "@/lib/api/typebox/common";
import { ENTERPRISE_RESULT_STATUS } from "@/lib/enterprise/contact-payload";
import { unwrap } from "@/lib/utils/base";
import { sendContactMessage } from "@/openapi";
import { deriveUpstream } from "@/server/constants";
import { rateLimit } from "@/server/rate-limit";
import { Elysia, status } from "elysia";
import { submitEnterpriseInquiry } from "./contact.service";

// Enterprise PRD 7.4: five inquiries per client address per ten minutes, counted
// before anything is validated or sent. The plain form keeps the gateway's own
// limits only, as before.
const enterpriseLimit = rateLimit("enterprise-contact", 5, 10 * 60_000);

// Two callers, one gateway endpoint. The plain contact form passes through
// untouched. An enterprise inquiry (`source: "enterprise"`) is validated here
// and answers with its own `{ result }` envelope; the two never mix.
export const contactRoute = new Elysia({ prefix: "/contact" })
  .derive(deriveUpstream)
  .post(
    "/",
    async ({ body, upstream, request }) => {
      if ("source" in body) {
        if (await enterpriseLimit({ request }))
          return status(429, { result: "rate_limited" as const });
        const response = await submitEnterpriseInquiry(
          body,
          (message, turnstile) =>
            sendContactMessage(message, { turnstile }, upstream),
        );
        return response.result === "sent"
          ? response
          : status(ENTERPRISE_RESULT_STATUS[response.result], response);
      }
      const { turnstile, ...message } = body;
      return unwrap(await sendContactMessage(message, { turnstile }, upstream));
    },
    { body: contactRouteBody },
  );
