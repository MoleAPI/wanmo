import { isRecord } from "@/lib/utils/base";
import { STUDIO_PROMPT_MAX } from "./studio-params";

export const SCENES = [
  "SPEECH",
  "ARTICLE",
  "SOCIAL",
  "EMAIL",
  "CUSTOM",
] as const;
export const STYLES = ["CONCISE", "STORY", "FORMAL"] as const;
export const LENGTHS = ["SHORT", "LONG"] as const;
export const COUNTS = [1, 3, 5] as const;
export const DRAFT_STORAGE_KEY = "wanmo.studio.text.login";
export type TextDraft = {
  prompt: string;
  model: string;
  count: (typeof COUNTS)[number];
  scene: (typeof SCENES)[number];
  style: (typeof STYLES)[number];
  length: (typeof LENGTHS)[number];
  sourceConvId?: string;
  sourceMessageId?: string;
};

export function parseTextDraft(raw: unknown): TextDraft {
  const data = isRecord(raw) ? raw : {};
  const id = (value: unknown) =>
    typeof value === "string" && value.length <= 256 ? value : undefined;
  return {
    prompt:
      typeof data.prompt === "string"
        ? data.prompt.slice(0, STUDIO_PROMPT_MAX)
        : "",
    model: id(data.model) ?? "",
    count: COUNTS.find((value) => value === data.count) ?? 1,
    scene: SCENES.find((value) => value === data.scene) ?? "SPEECH",
    style: STYLES.find((value) => value === data.style) ?? "CONCISE",
    length: LENGTHS.find((value) => value === data.length) ?? "SHORT",
    sourceConvId: id(data.sourceConvId),
    sourceMessageId: id(data.sourceMessageId),
  };
}
