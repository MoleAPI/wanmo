"use client";

import type { RpTab } from "@/lib/validation/rp-forms";
import { extensionsOpenAtom } from "../agent/extensions-store";
import { atom, useAtom, useAtomValue } from "jotai";
import dynamic from "next/dynamic";

const ExtensionsPanel = dynamic(() =>
  import("../agent/extensions-panel").then((m) => m.ExtensionsPanel),
);

const RoleLibrary = dynamic(() =>
  import("../role-library").then((m) => m.RoleLibrary),
);
const PersonaList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/persona/list").then(
    (m) => m.PersonaList,
  ),
);
const LorebookList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/lorebook/list").then(
    (m) => m.LorebookList,
  ),
);
const RoomHostPanel = dynamic(() =>
  import("@/components/pages/room/room-host-panel").then(
    (m) => m.RoomHostPanel,
  ),
);
const JsPluginList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/js-plugin/list").then(
    (m) => m.JsPluginList,
  ),
);

const VoiceSettingsDialog = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/voice/settings-dialog").then(
    (m) => m.VoiceSettingsDialog,
  ),
);

export const openRpTabAtom = atom<RpTab | null>(null);
export const roomPanelOpenAtom = atom(false);

export function RpDialogs() {
  const extensionsOpen = useAtomValue(extensionsOpenAtom);
  const [openTab, setOpenTab] = useAtom(openRpTabAtom);
  const [roomOpen, setRoomOpen] = useAtom(roomPanelOpenAtom);
  return (
    <>
      {extensionsOpen && <ExtensionsPanel />}
      {roomOpen && <RoomHostPanel open onOpenChange={setRoomOpen} />}
      {(openTab === "characters" || openTab === "presets") && (
        <RoleLibrary
          key={openTab}
          initialTab={openTab}
          onClose={() => setOpenTab(null)}
        />
      )}
      {openTab === "personas" && (
        <PersonaList
          open
          onOpenChange={(o) => setOpenTab(o ? "personas" : null)}
        />
      )}
      {openTab === "lorebooks" && (
        <LorebookList
          open
          onOpenChange={(o) => setOpenTab(o ? "lorebooks" : null)}
        />
      )}
      {openTab === "js-plugins" && (
        <JsPluginList
          open
          onOpenChange={(o) => setOpenTab(o ? "js-plugins" : null)}
        />
      )}
      {openTab === "voice" && (
        <VoiceSettingsDialog
          open
          onOpenChange={(o) => setOpenTab(o ? "voice" : null)}
        />
      )}
    </>
  );
}
