"use client";

import { env } from "@/lib/config/env";
import { LEGACY_DB_APP_NAME } from "@/lib/db/client/sahpool/pool-name";

type OwnershipMessage = { type: "want"; dbPath: string };

const supported =
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined";

const channels = new Map<string, BroadcastChannel>();

function ensureChannel(dbPath: string): BroadcastChannel | null {
  if (!supported) return null;
  // Tabs loaded before the rename still listen on this pool's old channel.
  const appName =
    dbPath === `${LEGACY_DB_APP_NAME.toLowerCase()}.sqlite`
      ? LEGACY_DB_APP_NAME
      : env.appName;
  const name = `${appName}-db-ownership`;
  const existing = channels.get(name);
  if (existing) return existing;
  const channel = new BroadcastChannel(name);
  channels.set(name, channel);
  return channel;
}

export function requestOwnership(dbPath: string): void {
  ensureChannel(dbPath)?.postMessage({
    type: "want",
    dbPath,
  } satisfies OwnershipMessage);
}

export function subscribeWant(dbPath: string, onWant: () => void): () => void {
  const ch = ensureChannel(dbPath);
  if (!ch) return () => {};
  const handler = (event: MessageEvent<OwnershipMessage>) => {
    if (event.data?.type !== "want" || event.data.dbPath !== dbPath) return;
    onWant();
  };
  ch.addEventListener("message", handler);
  return () => ch.removeEventListener("message", handler);
}
