import { deriveOutputModality } from "@/lib/api/model-modality";
import { submitVideoTask } from "@/server/ai/chat/media/task.service";
import {
  authedUpstreamHeaders,
  resolveBestKey,
} from "@/server/billing/token/best-key.service";
import { getModelByName } from "@/server/models/pricing/pricing.service";
import { providerCapabilities } from "@/lib/studio/provider-capabilities";
import { Elysia, t, status } from "elysia";

export const studioVideoRoute = new Elysia().post(
  "/video-submit",
  async ({ body, cookie }) => {
    const headers = await authedUpstreamHeaders(cookie);
    if (!headers) throw status(401);
    const key = await resolveBestKey(headers);
    if (!key) throw status(403);
    const model = await getModelByName(body.model);
    if (!model || !model.online || deriveOutputModality(model) !== "video")
      throw status(400);
    const caps = providerCapabilities(model, true);
    if (body.references.length > caps.referenceImages) throw status(400);
    if (body.duration && !caps.durations.includes(body.duration))
      throw status(400);
    const options = {
      size: body.size,
      duration: body.duration,
      ...(body.references.length > 1 ? { images: body.references } : {}),
    };
    const data = await submitVideoTask(
      `sk-${key}`,
      body.model,
      body.prompt,
      undefined,
      body.references[0],
      options,
    );
    return { success: true, data };
  },
  {
    body: t.Object({
      model: t.String({ minLength: 1, maxLength: 128 }),
      prompt: t.String({ minLength: 1, maxLength: 8000 }),
      references: t.Array(
        t.String({
          pattern: "^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$",
          maxLength: 5_600_000,
        }),
        { maxItems: 10 },
      ),
      size: t.Optional(
        t.String({
          pattern:
            "^(1280x720|720x1280|1920x1080|1080x1920|720x720|1080x1080)$",
        }),
      ),
      duration: t.Optional(t.Integer({ minimum: 4, maximum: 10 })),
    }),
  },
);
