import { expect, test } from "bun:test";
import {
  readStudioHandoff,
  sendStudioHandoff,
  takeStudioHandoff,
  type StudioHandoff,
} from "./handoff";

const note: StudioHandoff = {
  kind: "text",
  prompt: "draft 🪄",
  sourceConvId: "c-7",
  sourceMessageId: "m-8",
};

test("the split pane delivers a message to its target once, without storage", () => {
  sendStudioHandoff("studio", note, false);
  expect(takeStudioHandoff("chat", null)).toBeNull();
  expect(takeStudioHandoff("studio", null)).toEqual(note);
  expect(takeStudioHandoff("studio", null)).toBeNull();
});

test("full screen needs the matching opaque id and consumes the saved transfer", () => {
  const id = sendStudioHandoff("chat", note, true);
  expect(id).not.toContain(note.prompt);
  expect(takeStudioHandoff("chat", null)).toBeNull();
  expect(takeStudioHandoff("chat", "wrong")).toBeNull();
  expect(takeStudioHandoff("chat", id)).toEqual(note);
  expect(takeStudioHandoff("chat", id)).toBeNull();
});

test("handoff preserves known fields and rejects unsafe attachment URLs", () => {
  const asset = { url: "https://cdn.example/movie.mp4", mime: "video/mp4" };
  expect(
    readStudioHandoff({
      ...note,
      assets: [
        asset,
        { url: "javascript:alert(1)", mime: "image/png" },
        { url: "data:text/html;base64,QQ==", mime: "image/png" },
      ],
      extra: "ignored",
    }),
  ).toEqual({ ...note, assets: [asset] });
  expect(readStudioHandoff({ kind: "html", prompt: "" })).toBeNull();
});

test("a new document reads the session copy and removes it after delivery", () => {
  const saved = new Map([
    ["wanmo:handoff:studio", JSON.stringify({ id: "transfer", data: note })],
  ]);
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage",
  );
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => saved.get(key) ?? null,
      removeItem: (key: string) => saved.delete(key),
    },
  });
  try {
    expect(takeStudioHandoff("studio", "unrelated")).toBeNull();
    expect(takeStudioHandoff("studio", "transfer")).toEqual(note);
    expect(saved.size).toBe(0);
  } finally {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("navigation keeps a studio transfer for the matching receiving pane", () => {
  const id = sendStudioHandoff(
    "studio",
    { ...note, kind: "image", model: "gpt-image-1" },
    true,
  );
  expect(takeStudioHandoff("studio", null)).toBeNull();
  expect(takeStudioHandoff("studio", "previous")).toBeNull();
  expect(takeStudioHandoff("studio", id)).toEqual({
    ...note,
    kind: "image",
    model: "gpt-image-1",
  });
  expect(takeStudioHandoff("studio", id)).toBeNull();
});
