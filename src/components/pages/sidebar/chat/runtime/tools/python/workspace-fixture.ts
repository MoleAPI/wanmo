export class Directory {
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
