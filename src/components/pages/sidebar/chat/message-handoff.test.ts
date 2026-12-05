import { expect, test } from "bun:test";
import { messageToStudio } from "./message-handoff";

test("message handoff keeps only visible text, and resolves stored or linked media", async () => {
  const source = { sourceConvId: "conv", sourceMessageId: "msg" };
  expect(
    await messageToStudio(
      [
        { type: "reasoning", text: "hidden" },
        { type: "text", text: "draft" },
      ],
      source,
      async () => null,
    ),
  ).toEqual({ ...source, kind: "text", prompt: "draft" });
  expect(
    await messageToStudio(
      [{ type: "text", text: "{{inlay::one}}" }],
      source,
      async () => ({ url: "/one.webp", mime: "image/webp", prompt: "river" }),
    ),
  ).toEqual({
    ...source,
    kind: "image",
    prompt: "river",
    assets: [{ url: "/one.webp", mime: "image/webp" }],
  });
  expect(
    await messageToStudio(
      [{ type: "text", text: "Edit\n![video](https://cdn.test/one.webm)" }],
      source,
      async () => null,
    ),
  ).toEqual({
    ...source,
    kind: "video",
    prompt: "Edit",
    assets: [{ url: "https://cdn.test/one.webm", mime: "video/webm" }],
  });
});
