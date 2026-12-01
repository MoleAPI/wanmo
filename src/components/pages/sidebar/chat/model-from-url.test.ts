import { describe, expect, it } from "bun:test";
import {
  chatHrefForModel,
  chatPathForModel,
  pickRequestedModel,
} from "./model-from-url";

const catalog = [{ model_name: "gpt-image-2" }, { model_name: "claude-x" }];

describe("/chat?model=<id> handoff (P1-5)", () => {
  it("selects a model the catalog lists", () => {
    expect(pickRequestedModel("gpt-image-2", catalog)).toBe("gpt-image-2");
    expect(pickRequestedModel(" claude-x ", catalog)).toBe("claude-x");
  });

  it("ignores a missing, empty or unknown id", () => {
    expect(pickRequestedModel(null, catalog)).toBeNull();
    expect(pickRequestedModel("", catalog)).toBeNull();
    expect(pickRequestedModel("not-a-model", catalog)).toBeNull();
  });

  it("model pages hand over /chat?model=<id>", () => {
    expect(chatHrefForModel("gpt-image-2")).toEqual({
      pathname: "/chat",
      query: { model: "gpt-image-2" },
    });
    expect(chatPathForModel("vendor/model:free")).toBe(
      "/chat?model=vendor%2Fmodel%3Afree",
    );
  });

  it("the detail CTA and the chat page both use the shared helpers", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const cta = readFileSync(
      join(
        import.meta.dir,
        "../../navbar/models/detail/header/try-in-chat-button.tsx",
      ),
      "utf8",
    );
    expect(cta).toContain("chatHrefForModel(props.modelName)");
    expect(cta).toContain("chatPathForModel(props.modelName)");
    const chat = readFileSync(join(import.meta.dir, "chat.tsx"), "utf8");
    expect(chat).toContain('useQueryState("model")');
    expect(chat).toContain("pickRequestedModel(requested, catalog)");
  });
});
