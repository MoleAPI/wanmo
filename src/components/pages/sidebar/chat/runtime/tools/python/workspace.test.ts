import { expect, test } from "bun:test";
import { readWorkspace, writeWorkspace, deleteWorkspace } from "./workspace";
class Directory {
  dirs = new Map<string, Directory>();
  files = new Map<string, Uint8Array>();
  async getDirectoryHandle(
    name: string,
    opts?: { create?: boolean },
  ): Promise<Directory> {
    if (!this.dirs.has(name)) {
      if (!opts?.create) throw new DOMException("missing", "NotFoundError");
      this.dirs.set(name, new Directory());
    }
    return this.dirs.get(name)!;
  }
  async getFileHandle(name: string, opts?: { create?: boolean }) {
    if (!this.files.has(name)) {
      if (!opts?.create) throw new DOMException("missing", "NotFoundError");
      this.files.set(name, new Uint8Array());
    }
    return {
      getFile: async () => ({
        arrayBuffer: async () => this.files.get(name)!.slice().buffer,
      }),
      createWritable: async () => {
        let draft = new Uint8Array();
        return {
          write: async (bytes: Uint8Array) => {
            draft = bytes.slice();
          },
          close: async () => {
            this.files.set(name, draft);
          },
          abort: async () => {},
        };
      },
    };
  }
  async removeEntry(name: string) {
    if (!this.dirs.delete(name))
      throw new DOMException("missing", "NotFoundError");
  }
}
test("OPFS snapshots isolate, restore and delete conversation files", async () => {
  const root = new Directory();
  const storage = Object.getOwnPropertyDescriptor(navigator, "storage");
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: { getDirectory: async () => root },
  });
  try {
    const files = [
      {
        name: "/work/output/result.txt",
        bytes: new TextEncoder().encode("saved"),
      },
    ];
    await writeWorkspace("a", files);
    await writeWorkspace("b", [
      { ...files[0], bytes: new TextEncoder().encode("other") },
    ]);
    expect(await readWorkspace("a")).toEqual(files);
    expect(new TextDecoder().decode((await readWorkspace("b"))[0].bytes)).toBe(
      "other",
    );
    await deleteWorkspace("a");
    expect(await readWorkspace("a")).toEqual([]);
    expect(await readWorkspace("b")).toHaveLength(1);
    await writeWorkspace("b", []);
    expect(await readWorkspace("b")).toEqual([]);
    await expect(
      writeWorkspace("b", [{ ...files[0], name: "/work/../escape" }]),
    ).rejects.toThrow("Invalid workspace path");
  } finally {
    if (storage) Object.defineProperty(navigator, "storage", storage);
    else Reflect.deleteProperty(navigator, "storage");
  }
});
