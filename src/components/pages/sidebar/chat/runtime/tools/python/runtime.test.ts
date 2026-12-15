import { expect, test } from "bun:test";
import { Directory } from "./workspace-fixture";
import { readWorkspace, writeWorkspace } from "./workspace";
import { runPython, deletePythonWorkspace } from "./runtime";

test("a failed interpreter start keeps the saved workspace and retries its restore", async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const originalStorage = Object.getOwnPropertyDescriptor(navigator, "storage");
  const root = new Directory();
  const events = new EventTarget();
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: { getDirectory: async () => root },
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: events,
  });
  const jobs: {
    id: number;
    workspace: { name: string; bytes: Uint8Array }[];
  }[] = [];
  const send = (source: unknown, data: unknown) => {
    const event = new Event("message");
    Object.defineProperties(event, {
      source: { value: source },
      data: { value: data },
    });
    events.dispatchEvent(event);
  };
  let fail = true;
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => {
        const target = {
          postMessage: (job: (typeof jobs)[number]) => {
            jobs.push(job);
            queueMicrotask(() =>
              send(target, {
                type: "done",
                id: job.id,
                ok: !fail,
                error: fail ? "Unable to load interpreter" : undefined,
                workspace: fail ? undefined : job.workspace,
                files: [],
              }),
            );
          },
        };
        return {
          contentWindow: target,
          style: {},
          setAttribute() {},
          remove() {},
        };
      },
      body: {
        appendChild: (frame: { contentWindow: unknown }) =>
          queueMicrotask(() =>
            send(frame.contentWindow, { type: "frame-ready" }),
          ),
      },
    },
  });
  try {
    const files = [
      {
        name: "/work/output/result.txt",
        bytes: new TextEncoder().encode("saved"),
      },
    ];
    await writeWorkspace("retry-test", files);
    expect((await runPython("retry-test", "1", [], 1000)).ok).toBe(false);
    expect(await readWorkspace("retry-test")).toEqual(files);
    fail = false;
    expect((await runPython("retry-test", "1", [], 1000)).ok).toBe(true);
    expect(jobs[1].workspace).toEqual(files);
    await deletePythonWorkspace("retry-test");
  } finally {
    for (const [target, name, descriptor] of [
      [globalThis, "window", originalWindow],
      [globalThis, "document", originalDocument],
      [navigator, "storage", originalStorage],
    ] as const) {
      if (descriptor) Object.defineProperty(target, name, descriptor);
      else Reflect.deleteProperty(target, name);
    }
  }
});
