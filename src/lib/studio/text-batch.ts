import { isRecord } from "@/lib/utils/base";
import type { StudioCatalogModel, StudioCostEstimate } from "./studio-params";

export function supportsTextEndpoint(model: StudioCatalogModel) {
  return (
    model.supported_endpoint_types?.some(
      (endpoint) => endpoint === "openai" || endpoint === "openai-response",
    ) ?? false
  );
}

export const TEXT_OUTPUT_TOKENS = 1024;
export const TEXT_RATE_HEADERS = [
  "x-ratelimit-remaining-requests",
  "x-ratelimit-remaining-tokens",
  "retry-after",
] as const;

export interface DraftRequest {
  model: string;
  input: string;
  instructions: string;
  images?: string[];
}

export type DraftResult =
  | { state: "queued" | "running" | "cancelled" | "failed" }
  | { state: "limited"; retryAt: number }
  | { state: "done"; text: string };

export function estimateInput(request: DraftRequest) {
  const text = request.input + request.instructions;
  // Approximate Latin text at four characters/token, other scripts conservatively.
  return Math.ceil(text.replace(/[^\x00-\x7f]/g, "xxxx").length / 4);
}

export function estimateDraftCost(
  price: StudioCostEstimate,
  request: DraftRequest,
) {
  if (price.kind === "free") return 0;
  if (price.kind === "fixed") return price.total;
  if (price.kind === "tokens")
    return (
      (estimateInput(request) * price.input +
        TEXT_OUTPUT_TOKENS * price.output) /
      1_000_000
    );
  return null;
}

export function responseText(value: unknown): string | null {
  if (
    !isRecord(value) ||
    value.error ||
    (value.status && value.status !== "completed")
  )
    return null;
  if (Array.isArray(value.choices)) {
    const first: unknown = value.choices[0];
    const content =
      isRecord(first) && isRecord(first.message) ? first.message.content : null;
    const text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content
              .flatMap((part: unknown) =>
                isRecord(part) &&
                part.type === "text" &&
                typeof part.text === "string"
                  ? [part.text]
                  : [],
              )
              .join("\n")
          : "";
    return text.trim() ? text : null;
  }
  if (typeof value.output_text === "string" && value.output_text.trim())
    return value.output_text;
  if (!Array.isArray(value.output)) return null;
  const parts = value.output.flatMap((item: unknown) =>
    isRecord(item) && item.type === "message" && Array.isArray(item.content)
      ? item.content.flatMap((part: unknown) =>
          isRecord(part) &&
          part.type === "output_text" &&
          typeof part.text === "string"
            ? [part.text]
            : [],
        )
      : [],
  );
  const text = parts.join("\n");
  return text.trim() ? text : null;
}

function remaining(headers: Headers, name: string) {
  const raw = headers.get(name);
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

function allowed(headers: Headers, tokenBudget: number) {
  const rpm = remaining(headers, TEXT_RATE_HEADERS[0]);
  const tpm = remaining(headers, TEXT_RATE_HEADERS[1]);
  return Math.min(
    rpm ?? 1,
    tpm === null ? 1 : Math.floor(tpm / tokenBudget),
    2,
  );
}

function retryTime(headers: Headers) {
  const raw = headers.get("retry-after");
  if (raw && /^\d+$/.test(raw))
    return Date.now() + Math.max(1, Number(raw)) * 1000;
  const time = raw ? Date.parse(raw) : NaN;
  return time > Date.now() ? time : Date.now() + 60_000;
}

/** The first response establishes this user's headroom. The gateway enforces concurrency. */
export async function runDraftQueue(
  jobs: readonly {
    index: number;
    request: DraftRequest;
    signal?: AbortSignal;
  }[],
  signal: AbortSignal,
  update: (index: number, result: DraftResult) => void,
  send: (request: DraftRequest, signal: AbortSignal) => Promise<Response>,
  cooldown: { current: number },
) {
  const queue = jobs.slice();
  const tokenBudget =
    TEXT_OUTPUT_TOKENS +
    Math.max(0, ...jobs.map(({ request }) => estimateInput(request)));
  let width = 1;
  while (queue.length) {
    if (signal.aborted || cooldown.current > Date.now()) {
      for (const job of queue)
        update(
          job.index,
          signal.aborted || job.signal?.aborted
            ? { state: "cancelled" }
            : { state: "limited", retryAt: cooldown.current },
        );
      break;
    }
    const wave = queue.splice(0, width);
    const capacities = await Promise.all(
      wave.map(async ({ index, request, signal: individual }) => {
        const draftSignal = individual
          ? AbortSignal.any([signal, individual])
          : signal;
        if (draftSignal.aborted) {
          update(index, { state: "cancelled" });
          return 1;
        }
        update(index, { state: "running" });
        try {
          const res = await send(request, draftSignal);
          draftSignal.throwIfAborted();
          const capacity = allowed(res.headers, tokenBudget);
          if (res.status === 429 || capacity === 0)
            cooldown.current = Math.max(
              cooldown.current,
              retryTime(res.headers),
            );
          if (res.status === 429)
            update(index, { state: "limited", retryAt: cooldown.current });
          else if (!res.ok) update(index, { state: "failed" });
          else {
            const body: unknown = await res.json();
            draftSignal.throwIfAborted();
            update(
              index,
              isRecord(body) &&
                typeof body.text === "string" &&
                body.text.trim()
                ? { state: "done", text: body.text }
                : { state: "failed" },
            );
          }
          return capacity;
        } catch {
          update(index, {
            state: draftSignal.aborted ? "cancelled" : "failed",
          });
          return 1;
        }
      }),
    );
    width = Math.max(1, Math.min(...capacities));
  }
}

export function sendDraft(body: DraftRequest, signal: AbortSignal) {
  return fetch("/api/ai/text/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}
