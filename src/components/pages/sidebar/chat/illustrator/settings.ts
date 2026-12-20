"use client";

import { jsonArray } from "@/lib/utils/base";
import {
  readLocalConversationSettings,
  readPrimaryCharacter,
} from "@/lib/db/client/data/chat/chat";
import { presetStore } from "@/lib/db/client/data/rp/rp";

export type IllustratorConvSettings = {
  imageEnabled: boolean;
  utilityModel: string | null;
  defaultModel: string | null;
  promptInstruction: string | undefined;
  imageModel: string | null;
  imageGroup: string | null;
  imagePreview: boolean;
  refMediaIds: string[];
};

export async function resolveIllustratorSettings(
  convId: string,
): Promise<IllustratorConvSettings | null> {
  const s = await readLocalConversationSettings(convId);
  if (!s) return null;
  const preset = s.presetId ? await presetStore.get(s.presetId) : null;
  let refMediaIds = jsonArray(s.imageRefIds).filter(
    (x) => typeof x === "string",
  );
  if (s.useCharAvatarRef ?? preset?.useCharAvatarRef) {
    const primary = await readPrimaryCharacter(convId);
    const avatarId = primary?.avatarMediaId;
    if (avatarId) refMediaIds = [avatarId, ...refMediaIds];
  }
  return {
    imageEnabled: !!(s.imageEnabled ?? preset?.imageEnabled),
    utilityModel: (s.utilityModel ?? preset?.utilityModel) || null,
    defaultModel: s.defaultModel ?? null,
    promptInstruction:
      s.promptInstruction ?? preset?.promptInstruction ?? undefined,
    imageModel: (s.imageModel ?? preset?.imageModel) || null,
    imageGroup: (s.imageModel ? null : preset?.imageGroup) || null,
    imagePreview: !!(s.imagePreview ?? preset?.imagePreview),
    refMediaIds,
  };
}
