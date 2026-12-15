import type { ChatLoadout } from "@/store/chat-store";
import type {
  UpdateConversationBindingsBody,
  UpdateConversationSettingsBody,
} from "@/lib/validation/chat";

export async function enableGeneratedCard(
  kind: "character" | "preset",
  id: string,
  target: {
    convId?: string | null;
    lorebookIds: string[];
    updateBindings: (args: {
      convId: string;
      body: UpdateConversationBindingsBody;
    }) => Promise<unknown>;
    updateSettings: (args: {
      convId: string;
      body: UpdateConversationSettingsBody;
    }) => Promise<unknown>;
    setLoadout: (update: (current: ChatLoadout) => ChatLoadout) => void;
    clearBuiltin: (field: "role" | "preset") => void;
  },
) {
  if (target.convId) {
    if (kind === "character")
      await target.updateBindings({
        convId: target.convId,
        body: {
          characters: [{ characterId: id, isActive: true }],
          lorebookIds: target.lorebookIds,
        },
      });
    else
      await target.updateSettings({
        convId: target.convId,
        body: { presetId: id },
      });
  } else {
    target.setLoadout((current) => ({
      ...current,
      ...(kind === "character" ? { characterIds: [id] } : { presetId: id }),
    }));
  }
  target.clearBuiltin(kind === "character" ? "role" : "preset");
}
