import { digest, MAX_SNAPSHOT_BYTES, SyncError } from "./policy";
import { openSnapshot, sealSnapshot } from "./snapshot";

export type DavConfig = {
  url: string;
  directory: string;
  username: string;
  password: string;
  passphrase: string;
  media: boolean;
};
export type DavStatus =
  | "disconnected"
  | "initial-empty"
  | "initial-remote"
  | "ready"
  | "busy"
  | "skipped"
  | "conflict"
  | "review"
  | "error";
export type DavState = {
  status: DavStatus;
  auto: boolean;
  lastSync?: number;
  error?: SyncError["code"];
  importing?: boolean;
};
export type SnapshotStore = {
  export: (media: boolean) => Promise<ArrayBuffer>;
  merge: (bytes: ArrayBuffer) => Promise<void>;
};
type Remote = { bytes: ArrayBuffer; etag: string; hash: string } | null;

export function snapshotUrl(config: Pick<DavConfig, "url" | "directory">) {
  try {
    const url = new URL(config.url);
    const parts = config.directory.split("/");
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.href.includes("?") ||
      url.href.includes("#") ||
      !parts.length ||
      parts.some((p) => !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(p)) ||
      (typeof location !== "undefined" && url.origin === location.origin)
    )
      throw 0;
    url.pathname =
      url.pathname.replace(/\/$/, "") +
      "/" +
      parts.map(encodeURIComponent).join("/") +
      "/wanmo-snapshot-v1.bin";
    return url.href;
  } catch {
    throw new SyncError("url");
  }
}

export function validateDavConfig(config: DavConfig) {
  snapshotUrl(config);
  if (
    config.passphrase.length < 12 ||
    !config.username ||
    !config.password ||
    /[:\x00-\x1f\x7f]/.test(config.username)
  )
    throw new SyncError("auth");
  return {
    url: new URL(config.url).href,
    directory: config.directory,
    username: config.username,
  };
}

function strongEtag(response: Response) {
  const etag = response.headers.get("ETag");
  if (!etag || !/^"[\x21\x23-\x7E]+"$/.test(etag)) throw new SyncError("etag");
  return etag;
}

async function boundedBody(response: Response) {
  const length = response.headers.get("Content-Length");
  if (length && Number(length) > MAX_SNAPSHOT_BYTES)
    throw new SyncError("size");
  const reader = response.body?.getReader();
  if (!reader) throw new SyncError("format");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_SNAPSHOT_BYTES) throw new SyncError("size");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes.buffer;
}

// All configuration and baselines live only in this page's memory.
export class DavSync {
  state: DavState = { status: "disconnected", auto: false };
  private config?: DavConfig;
  private url = "";
  private authorization = "";
  private abort?: AbortController;
  private running = false;
  private disconnectPending = false;
  private baseline?: { local: string; remote: string; etag: string };
  private reviewed?: string;
  private verifiedWrites = false;
  private failures = 0;
  private nextAttempt = 0;
  constructor(
    private store: SnapshotStore,
    private changed: (state: DavState) => void,
    private request: typeof fetch = (input, init) => fetch(input, init),
  ) {}
  private publish(patch: Partial<DavState>) {
    this.state = { ...this.state, ...patch };
    this.changed(this.state);
  }
  private async fetchAt(
    url: string,
    method: string,
    headers: Record<string, string> = {},
    body?: Uint8Array<ArrayBuffer>,
  ) {
    const res = await this.request(url, {
      method,
      headers: { Authorization: this.authorization, ...headers },
      body,
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.any([
        this.abort!.signal,
        AbortSignal.timeout(30_000),
      ]),
    });
    if (
      res.redirected ||
      res.type === "opaqueredirect" ||
      (res.url && res.url !== url) ||
      (res.status >= 300 && res.status < 400)
    )
      throw new SyncError("network");
    if (res.status === 401 || res.status === 403) throw new SyncError("auth");
    return res;
  }
  private async read(): Promise<Remote> {
    const res = await this.fetchAt(this.url, "GET");
    if (res.status === 404) return null;
    if (!res.ok) throw new SyncError("network");
    const etag = strongEtag(res);
    const bytes = await boundedBody(res);
    // Authenticate before treating a remote as a valid sync point.
    await openSnapshot(bytes, this.config!.passphrase);
    return { bytes, etag, hash: await digest(bytes) };
  }
  private checkCancelled() {
    if (this.abort!.signal.aborted) throw new SyncError("cancelled");
  }
  private async exclusive(action: () => Promise<void>) {
    if (this.running) return;
    this.running = true;
    this.abort = new AbortController();
    const perform = async () => {
      this.publish({ status: "busy", error: undefined });
      try {
        await action();
        this.failures = 0;
      } catch (error) {
        const code = this.abort!.signal.aborted
          ? "cancelled"
          : error instanceof SyncError
            ? error.code
            : "network";
        this.nextAttempt =
          Date.now() + Math.min(1_800_000, 300_000 * 2 ** this.failures++);
        this.publish({
          status: code === "conflict" ? "conflict" : "error",
          error: code,
          auto: code === "network" ? this.state.auto : false,
        });
      } finally {
        this.publish({ importing: false });
      }
    };
    try {
      if (typeof navigator !== "undefined" && navigator.locks) {
        await navigator.locks.request(
          "wanmo-webdav-sync",
          { ifAvailable: true },
          async (lock) => {
            if (lock) await perform();
          },
        );
      } else await perform();
    } finally {
      this.running = false;
      this.abort = undefined;
      if (this.disconnectPending) {
        this.disconnectPending = false;
        this.disconnect();
      }
    }
  }
  async connect(config: DavConfig) {
    if (this.running) return;
    this.disconnect();
    await this.exclusive(async () => {
      const destination = validateDavConfig(config);
      this.url = snapshotUrl(destination);
      this.config = { ...config };
      const encoded = new TextEncoder().encode(
        `${config.username}:${config.password}`,
      );
      this.authorization =
        "Basic " +
        btoa(Array.from(encoded, (b) => String.fromCharCode(b)).join(""));
      const remote = await this.read();
      this.publish({
        status: remote ? "initial-remote" : "initial-empty",
        auto: false,
      });
    });
  }
  // Probe a random, non-sensitive file, never the user's snapshot. A broken
  // server may ignore conditions; discovering that must not overwrite data.
  private async verifyWrites() {
    if (this.verifiedWrites) return;
    const probeUrl = new URL(this.url);
    probeUrl.pathname =
      probeUrl.pathname.slice(0, probeUrl.pathname.lastIndexOf("/") + 1) +
      `wanmo-check-${crypto.randomUUID()}.bin`;
    const probe = probeUrl.href;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const headers = { "Content-Type": "application/octet-stream" };
    const created = await this.fetchAt(
      probe,
      "PUT",
      { ...headers, "If-None-Match": "*" },
      bytes,
    );
    if (!created.ok) throw new SyncError("etag");
    const etag = strongEtag(created);
    const createAgain = await this.fetchAt(
      probe,
      "PUT",
      { ...headers, "If-None-Match": "*" },
      bytes,
    );
    if (createAgain.status !== 412) throw new SyncError("etag");
    const stale = await this.fetchAt(
      probe,
      "PUT",
      { ...headers, "If-Match": `"${crypto.randomUUID()}"` },
      bytes,
    );
    if (stale.status !== 412) throw new SyncError("etag");
    const head = await this.fetchAt(probe, "HEAD");
    if (!head.ok || strongEtag(head) !== etag) throw new SyncError("etag");
    this.verifiedWrites = true;
  }
  private async upload(remote: Remote, plain: ArrayBuffer) {
    await this.verifyWrites();
    const body = await sealSnapshot(plain, this.config!.passphrase);
    this.checkCancelled();
    const response = await this.fetchAt(
      this.url,
      "PUT",
      {
        "Content-Type": "application/octet-stream",
        ...(remote ? { "If-Match": remote.etag } : { "If-None-Match": "*" }),
      },
      body,
    );
    if (response.status === 412) throw new SyncError("conflict");
    if (!response.ok) throw new SyncError("network");
    strongEtag(response);
    const confirmed = await this.read();
    if (!confirmed || confirmed.hash !== (await digest(body.buffer)))
      throw new SyncError("conflict");
    this.baseline = {
      local: await digest(plain),
      remote: confirmed.hash,
      etag: confirmed.etag,
    };
    this.reviewed = undefined;
    this.nextAttempt = Date.now() + 300_000;
    this.publish({ status: "ready", lastSync: Date.now(), error: undefined });
  }
  async sync(initialUpload = false) {
    if (!this.config) return;
    await this.exclusive(async () => {
      if (this.reviewed) throw new SyncError("review");
      let remote: Remote;
      if (!this.baseline) {
        remote = await this.read();
        if (!initialUpload || remote) throw new SyncError("initial");
      } else {
        const head = await this.fetchAt(this.url, "HEAD");
        if (
          head.status === 404 ||
          (head.ok && strongEtag(head) !== this.baseline.etag)
        )
          throw new SyncError("conflict");
        if (!head.ok) throw new SyncError("network");
        remote = {
          etag: this.baseline.etag,
          hash: this.baseline.remote,
          bytes: new ArrayBuffer(0),
        };
      }
      const plain = await this.store.export(this.config!.media);
      this.checkCancelled();
      if (this.baseline && (await digest(plain)) === this.baseline.local) {
        this.publish({ status: "skipped" });
        this.nextAttempt = Date.now() + 300_000;
        return;
      }
      await this.upload(remote, plain);
    });
  }
  async merge() {
    if (!this.config) return;
    await this.exclusive(async () => {
      this.publish({ auto: false });
      const remote = await this.read();
      if (!remote) throw new SyncError("initial");
      const plain = await openSnapshot(remote.bytes, this.config!.passphrase);
      this.checkCancelled();
      this.publish({ importing: true });
      await this.store.merge(plain);
      this.reviewed = remote.hash;
      this.publish({ status: "review", error: undefined });
    });
  }
  async uploadReviewed() {
    if (!this.config || !this.reviewed) return;
    await this.exclusive(async () => {
      const remote = await this.read();
      if (!remote || remote.hash !== this.reviewed)
        throw new SyncError("conflict");
      await this.upload(remote, await this.store.export(this.config!.media));
    });
  }
  setAuto(auto: boolean) {
    this.publish({
      auto:
        auto &&
        !!this.baseline &&
        this.verifiedWrites &&
        ["ready", "skipped"].includes(this.state.status),
    });
  }
  async tick(
    now = Date.now(),
    foreground = typeof document !== "undefined" &&
      document.visibilityState === "visible",
  ) {
    if (foreground && this.state.auto && this.config && now >= this.nextAttempt)
      await this.sync();
  }
  cancel() {
    if (!this.state.importing) this.abort?.abort();
  }
  disconnect() {
    if (this.running) {
      this.disconnectPending = true;
      this.publish({ auto: false });
      this.cancel();
      return;
    }
    this.config = undefined;
    this.authorization = "";
    this.url = "";
    this.baseline = undefined;
    this.reviewed = undefined;
    this.verifiedWrites = false;
    this.publish({
      status: "disconnected",
      auto: false,
      error: undefined,
      lastSync: undefined,
    });
  }
}
