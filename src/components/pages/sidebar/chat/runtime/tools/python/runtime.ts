"use client";

import { ConversationPool } from "./conversation-pool";
import { readWorkspace, writeWorkspace, deleteWorkspace } from "./workspace";
import { rec } from "@/lib/utils/base";
import { frameSrcdoc } from "./frame-source";

export type PythonFile = { name: string; bytes: Uint8Array };
export type PythonRun =
  | {
      ok: true;
      stdout: string;
      stderr: string;
      result: string | null;
      files: PythonFile[];
    }
  | { ok: false; stdout: string; stderr: string; error: string };

// Loading the runtime and packages is not counted against the run timeout; the
// whole call still has a ceiling.
const LOAD_CEILING_MS = 180_000;

type SandboxSlot = {
  frame: HTMLIFrameElement | null;
  ready: Promise<void> | null;
  restored: boolean;
};
let seq = 0;
const pool = new ConversationPool<SandboxSlot>(
  () => ({ frame: null, ready: null, restored: false }),
  teardown,
);
function teardown(slot: SandboxSlot) {
  slot.frame?.remove();
  slot.frame = null;
  slot.ready = null;
  slot.restored = false;
}
function ensureFrame(slot: SandboxSlot): Promise<void> {
  if (slot.ready) return slot.ready;
  const el = document.createElement("iframe");
  // Never allow-same-origin: the code must not reach this origin's cookies or
  // the local chat database.
  el.setAttribute("sandbox", "allow-scripts");
  el.style.display = "none";
  el.srcdoc = frameSrcdoc();
  slot.frame = el;
  slot.ready = new Promise<void>((resolve, reject) => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== el.contentWindow) return;
      if (rec(e.data)?.type !== "frame-ready") return;
      clearTimeout(timer);
      window.removeEventListener("message", onMsg);
      resolve();
    };
    window.addEventListener("message", onMsg);
    const timer = setTimeout(() => {
      window.removeEventListener("message", onMsg);
      teardown(slot);
      reject(new Error("Python sandbox did not start"));
    }, 15_000);
  });
  document.body.appendChild(el);
  return slot.ready;
}

function filesOf(v: unknown): PythonFile[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((f) => {
    const r = rec(f);
    return r && typeof r.name === "string" && r.bytes instanceof Uint8Array
      ? [{ name: r.name, bytes: r.bytes }]
      : [];
  });
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

async function runOnce(
  slot: SandboxSlot,
  convId: string | null,
  code: string,
  packages: string[],
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<PythonRun> {
  if (signal?.aborted) throw new Error("Aborted");
  await ensureFrame(slot);
  const restoredFiles =
    !slot.restored && convId ? await readWorkspace(convId) : [];
  if (signal?.aborted) throw new Error("Aborted");
  const target = slot.frame;
  if (!target?.contentWindow)
    throw new Error("Python sandbox is not available");
  const id = ++seq;
  return new Promise<PythonRun>((resolve, reject) => {
    let runTimer: ReturnType<typeof setTimeout> | undefined;
    const fail = (message: string) => {
      cleanup();
      teardown(slot);
      reject(new Error(message));
    };
    const ceiling = setTimeout(
      () => fail("Python runtime took too long to load"),
      LOAD_CEILING_MS + timeoutMs,
    );
    const onAbort = () => fail("Aborted");
    const onMsg = (e: MessageEvent) => {
      if (e.source !== target.contentWindow) return;
      const m = rec(e.data);
      if (!m) return;
      if (m.type === "fatal")
        return fail(str(m.error) || "Python failed to start");
      if (m.id !== id) return;
      if (m.type === "ready") {
        runTimer = setTimeout(
          () =>
            fail(
              `TimeoutError: the code ran longer than ${Math.round(timeoutMs / 1000)}s; the interpreter was reset and its variables are gone`,
            ),
          timeoutMs,
        );
        return;
      }
      if (m.type !== "done") return;
      cleanup();
      slot.restored = Array.isArray(m.workspace);
      const persist =
        convId && slot.restored
          ? writeWorkspace(convId, filesOf(m.workspace))
          : Promise.resolve();
      persist.then(
        () =>
          resolve(
            m.ok === true
              ? {
                  ok: true,
                  stdout: str(m.stdout),
                  stderr: str(m.stderr),
                  result: typeof m.result === "string" ? m.result : null,
                  files: filesOf(m.files),
                }
              : {
                  ok: false,
                  stdout: str(m.stdout),
                  stderr: str(m.stderr),
                  error: str(m.error),
                },
          ),
        reject,
      );
    };
    const cleanup = () => {
      clearTimeout(ceiling);
      clearTimeout(runTimer);
      window.removeEventListener("message", onMsg);
      signal?.removeEventListener("abort", onAbort);
    };
    window.addEventListener("message", onMsg);
    signal?.addEventListener("abort", onAbort, { once: true });
    target.contentWindow?.postMessage(
      { id, code, packages, workspace: restoredFiles },
      "*",
    );
  });
}

// Each conversation owns a queue; up to three interpreters can run concurrently.
export function runPython(
  convId: string | null,
  code: string,
  packages: string[],
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<PythonRun> {
  return pool.run(convId ?? "draft", (slot) =>
    runOnce(slot, convId, code, packages, timeoutMs, signal),
  );
}
export async function deletePythonWorkspace(convId: string) {
  await pool.remove(convId);
  await deleteWorkspace(convId);
}
