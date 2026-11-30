import type { MessagePart } from "@/lib/ai/chat/messages";
import type { StudioHandoff } from "@/lib/studio/handoff";

type Asset = NonNullable<StudioHandoff["assets"]>[number];

function markdownMime(url: string, alt: string) {
  const inline = url.match(/^data:([^;,]+)/)?.[1];
  if (inline) return inline;
  const ext = url.split(/[?#]/)[0].split(".").pop()?.toLowerCase();
  if (ext === "webm" || ext === "mp4" || ext === "ogg") return "video/" + ext;
  if (ext === "mov") return "video/quicktime";
  if (alt === "video") return "video/mp4";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp" || ext === "gif" || ext === "avif") return "image/" + ext;
  return "image/png";
}

export async function messageToStudio(
  parts: readonly MessagePart[],
  source: Pick<StudioHandoff, "sourceConvId" | "sourceMessageId" | "model">,
  resolveInlay: (
    id: string,
  ) => Promise<(Asset & { prompt?: string | null }) | null>,
): Promise<StudioHandoff> {
  const assets: Asset[] = [];
  const prompts: string[] = [];
  const imagePrompts: string[] = [];
  for (const part of parts) {
    if (
      part.type === "file" &&
      /^(video|image)\//.test(part.mediaType) &&
      part.url
    ) {
      assets.push({ url: part.url, mime: part.mediaType });
    }
    if (part.type !== "text") continue;
    let value = part.text;
    for (const match of value.matchAll(/\{\{inlay::([\w-]+)\}\}/g)) {
      const media = await resolveInlay(match[1]);
      if (!media) continue;
      assets.push({ url: media.url, mime: media.mime });
      if (media.prompt) imagePrompts.push(media.prompt);
      value = value.replace(match[0], "");
    }
    value = value
      .replace(
        /!\[([^\]]*)\]\(([^)\s]+)\)/g,
        (markup: string, alt: string, url: string) => {
          if (
            alt === "audio" ||
            !/^(https?:\/\/|\/(?!\/)|blob:|data:(?:image|video)\/)/i.test(url)
          )
            return markup;
          assets.push({ url, mime: markdownMime(url, alt) });
          return "";
        },
      )
      .trim();
    if (value) prompts.push(value);
  }
  const kind = assets.some((asset) => asset.mime.startsWith("video/"))
    ? "video"
    : assets.some((asset) => asset.mime.startsWith("image/"))
      ? "image"
      : "text";
  return {
    kind,
    prompt: (prompts.length ? prompts : imagePrompts).join("\n\n"),
    ...source,
    ...(assets.length ? { assets } : {}),
  };
}
