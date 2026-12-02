import { expect, test } from "bun:test";
import {
  providerCapabilities,
  providerImageParams,
  normalizePixels,
  ratioPixels,
} from "./provider-capabilities";
import {
  capReferences,
  filterParamsToCapabilities,
} from "@/server/ai/image/capabilities";
import { buildBody, loadRefs } from "@/lib/ai/image/dispatch";
import type { ImageModelDescriptor } from "@/lib/ai/image/models";

const model = (name: string) =>
  ({
    model_name: name,
    metadata: { releaseTs: 0, imageParams: {} },
  }) as ImageModelDescriptor;

test("empty catalog blocks use family defaults and published limits win", () => {
  for (const name of [
    "gpt-image-1",
    "gemini-3-pro-image",
    "doubao-seedream-4",
  ]) {
    expect(providerCapabilities(model(name)).referenceImages).toBeGreaterThan(
      1,
    );
    expect(capReferences(model(name), [1, 2, 3])).toEqual([1, 2, 3]);
  }
  expect(providerCapabilities(model("imagen-4")).referenceImages).toBe(0);
  const published = model("gpt-image-1");
  published.metadata!.imageParams = {
    supportsReferences: false,
    supportsSize: false,
  } as never;
  expect(capReferences(published, [1])).toEqual([]);
  expect(providerImageParams(published).supportsSize).toBe(false);
});

test("image parameters preserve supported masks, sizes and advanced options", () => {
  const params = {
    width: 1536,
    height: 1024,
    maskUrl: "data:image/png;base64,AAAA",
    quality: "high",
    background: "transparent",
    outputFormat: "webp",
    n: 4,
  };
  expect(filterParamsToCapabilities(model("gpt-image-1"), params)).toEqual({
    params,
    dropped: [],
  });
  expect(
    filterParamsToCapabilities(model("imagen-4"), params).dropped,
  ).toContain("maskUrl");
  expect(normalizePixels(1001, 1, model("gpt-image-1"))).toEqual({
    width: 1008,
    height: 256,
  });
  expect(ratioPixels("16:9", "2K")).toEqual({ width: 2048, height: 1152 });
});

test("dispatch carries multiple images, masks and provider sizes", async () => {
  const refs = await loadRefs([
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=",
  ]);
  const args = {
    model: "gpt-image-1",
    prompt: "edit",
    size: "1536x1024",
    refs: [...refs, ...refs],
    mask: refs[0],
    n: 4,
    quality: "high",
    background: "transparent",
    outputFormat: "webp",
  };
  const built = buildBody("image-generation", args);
  expect(built.kind).toBe("multipart");
  if (built.kind === "multipart") {
    expect(built.form.getAll("image[]")).toHaveLength(2);
    expect(built.form.get("mask")).toBeInstanceOf(Blob);
    expect(built.form.get("n")).toBe("4");
    expect(built.form.get("size")).toBe("1536x1024");
  }
  const chat = buildBody("openai", args);
  if (chat.kind === "json") {
    const body = JSON.parse(chat.body);
    expect(body.messages[0].content).toHaveLength(3);
    expect(body.size).toBe("1536x1024");
  }
  const seedream = buildBody("image-generation", {
    ...args,
    model: "doubao-seedream-4",
    mask: undefined,
  });
  if (seedream.kind === "json")
    expect(JSON.parse(seedream.body).image).toHaveLength(2);
  else throw new Error("expected JSON references");
});

test("rounded image pixels retain a supported native aspect ratio", () => {
  const built = buildBody("gemini", {
    model: "gemini-3-pro-image",
    prompt: "portrait",
    refs: [],
    size: "1024x688",
  });
  if (built.kind !== "json") throw new Error("expected native JSON");
  expect(JSON.parse(built.body).generationConfig.imageConfig).toEqual({
    aspectRatio: "3:2",
    imageSize: "1K",
  });
  expect(providerCapabilities(model("gemini-3-pro-image")).customPixels).toBe(
    false,
  );
});
