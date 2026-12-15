"use client";
import { zipSync, unzipSync } from "fflate";
import type { PythonFile } from "./runtime";
async function directory(convId: string, create: boolean) {
  const root = await navigator.storage.getDirectory();
  const workspaces = await root.getDirectoryHandle("chat-python-workspaces", {
    create,
  });
  return workspaces.getDirectoryHandle(encodeURIComponent(convId), { create });
}
export async function readWorkspace(convId: string): Promise<PythonFile[]> {
  try {
    const dir = await directory(convId, false);
    const file = await (await dir.getFileHandle("workspace.zip")).getFile();
    return Object.entries(
      unzipSync(new Uint8Array(await file.arrayBuffer())),
    ).map(([name, bytes]) => ({ name: `/work/${name}`, bytes }));
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError")
      return [];
    throw error;
  }
}
export async function writeWorkspace(convId: string, files: PythonFile[]) {
  const dir = await directory(convId, true);
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) {
    if (
      !file.name.startsWith("/work/") ||
      file.name.split("/").some((part) => part === "..")
    )
      throw new Error("Invalid workspace path");
    entries[file.name.slice(6)] = file.bytes;
  }
  const bytes = zipSync(entries, { level: 0 });
  // createWritable replaces the previous snapshot only after close succeeds.
  const writer = await (
    await dir.getFileHandle("workspace.zip", { create: true })
  ).createWritable();
  try {
    await writer.write(bytes as Uint8Array<ArrayBuffer>);
    await writer.close();
  } catch (error) {
    await writer.abort();
    throw error;
  }
}
export async function deleteWorkspace(convId: string) {
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle("chat-python-workspaces");
    await dir.removeEntry(encodeURIComponent(convId), { recursive: true });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "NotFoundError"))
      throw error;
  }
}
