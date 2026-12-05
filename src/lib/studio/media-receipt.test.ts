import { expect, test } from "bun:test";
import {
  clearStudioHistory,
  readStudioHistory,
  reuseStudioHistory,
  saveStudioHistory,
  STUDIO_HISTORY_KEY,
  type StudioHistoryEntry,
} from "./media-receipt";
import { studioApiSnippets } from "./snippets";

test("local history evicts oldest entries, sanitizes outputs, reuses parameters and clears", () => {
  const data = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
    },
  });
  try {
    const entry: StudioHistoryEntry = {
      id: "0",
      createdAt: 0,
      hasReference: true,
      draft: {
        mediaType: "video",
        model: "video-model",
        mode: "image-to-video",
        prompt: "A quiet sea",
        aspectRatio: "16:9",
        resolution: "720p",
        durationSeconds: 4,
        templateId: null,
      },
      outputs: [
        { url: "https://example.com/result.mp4", mime: "video/mp4" },
        { url: "data:image/png;base64,AAAA", mime: "image/png" },
      ],
    };
    for (let n = 0; n < 22; n++)
      saveStudioHistory({ ...entry, id: String(n), createdAt: n });
    const rows = readStudioHistory();
    expect(rows).toHaveLength(20);
    expect(rows[0].id).toBe("21");
    expect(rows.at(-1)?.id).toBe("2");
    expect(data.get(STUDIO_HISTORY_KEY)).not.toContain("base64");
    expect(reuseStudioHistory(rows[0])).toEqual({
      ...entry.draft,
      mode: "text-to-video",
    });
    expect(rows[0].outputs).toHaveLength(1);
    saveStudioHistory({ ...entry, id: "21", createdAt: 22 });
    expect(readStudioHistory()).toHaveLength(20);
    expect(clearStudioHistory()).toEqual([]);
    data.set(STUDIO_HISTORY_KEY, "broken");
    expect(readStudioHistory()).toEqual([]);
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("every API language carries the video dimensions and duration", () => {
  const snippets = studioApiSnippets({
    mediaType: "video",
    model: "video-model",
    prompt: "A quiet sea",
    aspectRatio: "9:16",
    resolution: "1080p",
    durationSeconds: 8,
    apiUrl: "https://api.example.com",
    siteOrigin: "https://example.com",
    keyVar: "WANMO_API_KEY",
  });
  for (const snippet of snippets) {
    expect(snippet.code).toContain("1080x1920");
    expect(snippet.code).toContain("8");
    expect(snippet.code).toContain("WANMO_API_KEY");
  }
});

test("text snippets use the batch request unchanged and escape shell quotes", () => {
  const textRequest = {
    model: "text-model",
    input: "A writer's brief",
    instructions: "Write one draft",
  };
  const snippets = studioApiSnippets({
    mediaType: "text",
    model: textRequest.model,
    prompt: textRequest.input,
    textRequest,
    apiUrl: "https://api.example.com",
    siteOrigin: "https://example.com",
    keyVar: "WANMO_API_KEY",
  });
  for (const snippet of snippets) {
    expect(snippet.code).toContain("Write one draft");
    expect(snippet.code).toContain("text-model");
  }
  expect(snippets[0].code).toContain("/v1/responses");
  expect(snippets[0].code).toContain("writer'" + "\\" + "''s");
});

test("reference snippets select edits for images and carry video references", () => {
  for (const mediaType of ["image", "video"] as const) {
    const snippets = studioApiSnippets({
      mediaType,
      model: "media-model",
      prompt: "A quiet sea",
      reference: "https://example.com/reference.png",
      apiUrl: "https://api.example.com",
      siteOrigin: "https://example.com",
      keyVar: "WANMO_API_KEY",
    });
    for (const snippet of snippets)
      expect(snippet.code).toContain("https://example.com/reference.png");
    expect(snippets[0].code).toContain(
      mediaType === "image" ? "/v1/images/edits" : "/v1/video/generations",
    );
    expect(snippets[0].code).toContain(
      mediaType === "image" ? "image_url" : '"image"',
    );
    if (mediaType === "image")
      expect(snippets[1].code).not.toContain("Poll GET");
  }
});
