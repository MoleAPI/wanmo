"use client";

import dynamic from "next/dynamic";
import { WorkspacePanesArt } from "./marketing-art";

// A client module of its own: server components may not use ssr:false. The
// poster is the static fallback until the chunk lands (no Suspense boundary).
export const ChatMockLazy = dynamic(
  () => import("./chat-mock-animated").then((m) => m.ChatMockAnimated),
  {
    ssr: false,
    loading: () => <WorkspacePanesArt className="aspect-auto h-104" />,
  },
);
