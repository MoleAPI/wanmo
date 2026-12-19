/**
 * The two public multimodal pages as /llms.txt and /llms-full.txt list
 * them. /create is a noindex workspace and is never listed.
 */
export function studioDiscoveryLines(
  page: (href: "/ai-image" | "/ai-video") => string,
): string[] {
  return [
    `- [AI Image Generator API](${page("/ai-image")}): text to image and image to image on \`/v1/images/generations\`, scene presets, live catalog pricing.`,
    `- [AI Video Generator API](${page("/ai-video")}): text to video and image to video as async tasks on \`/v1/video/generations\`, scene presets, live catalog pricing.`,
  ];
}
