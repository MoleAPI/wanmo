import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Real browser fetch/CORS, with virtual HTTPS responses intercepted before any
// network access. No TLS exception, external server or real account is used.
const chrome = process.env.CHROME_BIN;
type CdpMessage = {
  id?: number;
  method?: string;
  sessionId?: string;
  params: {
    requestId: string;
    request: {
      method: string;
      url: string;
      headers: Record<string, string>;
      postDataEntries?: { bytes: string }[];
    };
  };
  result: {
    browserContextId: string;
    targetId: string;
    sessionId: string;
    exceptionDetails?: unknown;
    result?: { value?: unknown };
  };
  error?: { message: string };
};
const pending = new Map<number, (message: CdpMessage) => void>();
let socket: WebSocket,
  browser: ReturnType<typeof Bun.spawn>,
  server: ReturnType<typeof Bun.serve>,
  profile: string;
let sequence = 0;
async function send(
  method: string,
  params: Record<string, unknown> = {},
  sessionId?: string,
): Promise<CdpMessage> {
  const id = ++sequence;
  const reply = await new Promise<CdpMessage>((resolve) => {
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  if (reply.error) throw new Error("test browser protocol error");
  return reply;
}

const files = new Map<string, { body: string; etag: string }>();
const calls: { method: string; url: string }[] = [];
let mode = "ok",
  revision = 0;
async function serveMock(message: CdpMessage) {
  const { request, requestId } = message.params;
  calls.push({ method: request.method, url: request.url });
  let responseCode = 200,
    body = "";
  const responseHeaders = [
    { name: "Access-Control-Allow-Origin", value: new URL(server.url).origin },
    {
      name: "Access-Control-Allow-Headers",
      value: "Authorization, If-Match, If-None-Match, Content-Type",
    },
    { name: "Access-Control-Allow-Methods", value: "GET, PUT, HEAD, OPTIONS" },
    { name: "Access-Control-Expose-Headers", value: "ETag" },
  ];
  const existing = files.get(request.url);
  if (request.method === "OPTIONS") responseCode = 204;
  else if (mode === "401") responseCode = 401;
  else if (mode === "redirect") {
    responseCode = 302;
    responseHeaders.push({
      name: "Location",
      value: "https://redirect.example.test/",
    });
  } else if (request.method === "PUT") {
    const headers = Object.fromEntries(
      Object.entries(request.headers).map(([key, value]) => [
        key.toLowerCase(),
        value,
      ]),
    );
    if (
      (headers["if-none-match"] === "*" && existing) ||
      (headers["if-match"] && headers["if-match"] !== existing?.etag)
    )
      responseCode = 412;
    else {
      // CDP Network supplies binary bodies as base64 entries, not UTF-8 text.
      const entries = request.postDataEntries as
        { bytes: string }[] | undefined;
      if (!entries) throw new Error("missing synthetic request body");
      body = Buffer.concat(
        entries.map((entry) => Buffer.from(entry.bytes, "base64")),
      ).toString("base64");
      const file = { body, etag: `"browser-${++revision}"` };
      files.set(request.url, file);
      responseCode = 201;
      responseHeaders.push({ name: "ETag", value: file.etag });
      body = "";
    }
  } else if (!existing) responseCode = 404;
  else {
    if (mode !== "no-etag")
      responseHeaders.push({ name: "ETag", value: existing.etag });
    if (request.method !== "HEAD") body = existing.body;
  }
  await send(
    "Fetch.fulfillRequest",
    {
      requestId,
      responseCode,
      responseHeaders: mode === "no-cors" ? [] : responseHeaders,
      body,
    },
    message.sessionId,
  );
}

async function evaluate(session: string, expression: string) {
  const reply = await send(
    "Runtime.evaluate",
    { expression, returnByValue: true, awaitPromise: true },
    session,
  );
  if (reply.result?.exceptionDetails)
    throw new Error("browser evaluation failed");
  return reply.result?.result?.value;
}

async function device() {
  const context = await send("Target.createBrowserContext");
  const target = await send("Target.createTarget", {
    url: "about:blank",
    browserContextId: context.result.browserContextId,
  });
  const attached = await send("Target.attachToTarget", {
    targetId: target.result.targetId,
    flatten: true,
  });
  const session = String(attached.result.sessionId);
  await send(
    "Fetch.enable",
    {
      patterns: [
        { urlPattern: "https://*.example.test/*", requestStage: "Request" },
      ],
    },
    session,
  );
  await send("Page.navigate", { url: server.url.href }, session);
  for (let i = 0; i < 100; i++) {
    if (await evaluate(session, "Boolean(window.makeDevice)"))
      return { session, context: context.result.browserContextId };
    await Bun.sleep(100);
  }
  throw new Error("browser fixture not ready");
}

describe.skipIf(!chrome)(
  "WebDAV transport in two isolated browser sessions",
  () => {
    beforeAll(async () => {
      const build = await Bun.build({
        entrypoints: [join(import.meta.dir, "webdav-browser/entry.ts")],
        target: "browser",
        plugins: [
          {
            name: "translation-marker",
            setup(builder) {
              builder.onResolve(
                { filter: /^@\/lib\/config\/constants$/ },
                () => ({ path: "marker", namespace: "test" }),
              );
              builder.onLoad({ filter: /.*/, namespace: "test" }, () => ({
                contents: "export const msg = key => key;",
                loader: "js",
              }));
            },
          },
        ],
      });
      if (!build.success) throw new Error("browser fixture build failed");
      const script = await build.outputs[0].text();
      const db = new Database(":memory:");
      db.exec(
        "CREATE TABLE conversations (id,title); INSERT INTO conversations VALUES ('synthetic','Synthetic conversation')",
      );
      const fixture = db.serialize();
      db.close();
      server = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
          const path = new URL(req.url).pathname;
          return path === "/entry.js"
            ? new Response(script, {
                headers: { "Content-Type": "text/javascript" },
              })
            : path === "/fixture"
              ? new Response(fixture)
              : new Response(
                  '<script type="module" src="/entry.js"></script>',
                  { headers: { "Content-Type": "text/html" } },
                );
        },
      });
      profile = mkdtempSync(join(tmpdir(), "webdav-browser-"));
      browser = Bun.spawn(
        [
          chrome!,
          "--headless=new",
          "--no-first-run",
          "--no-default-browser-check",
          "--remote-debugging-port=0",
          `--user-data-dir=${profile}`,
          "about:blank",
        ],
        { stdout: "ignore", stderr: Bun.file(join(profile, "stderr.log")) },
      );
      let endpoint = "";
      for (let i = 0; i < 200; i++) {
        try {
          const [port, path] = readFileSync(
            join(profile, "DevToolsActivePort"),
            "utf8",
          ).split("\n");
          endpoint = `ws://127.0.0.1:${port}${path}`;
          break;
        } catch {
          await Bun.sleep(100);
        }
      }
      if (!endpoint) throw new Error("test browser did not start");
      socket = new WebSocket(endpoint);
      socket.onmessage = (event) => {
        const message = JSON.parse(String(event.data));
        if (message.id) {
          pending.get(message.id)?.(message);
          pending.delete(message.id);
        } else if (message.method === "Fetch.requestPaused")
          void serveMock(message);
      };
      await new Promise((resolve) => {
        socket.onopen = resolve;
      });
    }, 30_000);
    afterAll(async () => {
      if (socket?.readyState === WebSocket.OPEN) await send("Browser.close");
      else browser?.kill();
      socket?.close();
      server?.stop(true);
      if (browser) await browser.exited;
      if (profile) {
        const target = resolve(profile),
          parent = resolve(tmpdir());
        if (
          !target.startsWith(parent + "/") &&
          !target.startsWith(parent + "\\")
        )
          throw new Error("invalid test cleanup path");
        rmSync(target, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 100,
        });
      }
    });

    test("CORS preflights, encrypted upload/download, ETag conflict and safe failures", async () => {
      const a = await device(),
        b = await device();
      try {
        await evaluate(a.session, "makeDevice()");
        await evaluate(b.session, "makeDevice()");
        expect(calls).toHaveLength(0);
        const beforeInvalid = calls.length;
        for (const url of [
          "https://user:synthetic@dav.example.test/",
          "https://dav.example.test/?",
          "https://dav.example.test/#",
          "https://dav.example.test/?token=synthetic",
          "http://dav.example.test/",
        ]) {
          expect(
            await evaluate(a.session, `checkForm(${JSON.stringify(url)})`),
          ).toMatchObject({
            destination: { url: "", directory: "wanmo", username: "" },
            fields: {
              url: "",
              directory: "",
              username: "",
              password: "",
              passphrase: "",
            },
          });
          await evaluate(
            a.session,
            `sync.connect({...config,url:${JSON.stringify(url)}})`,
          );
          expect(await evaluate(a.session, "sync.state.error")).toBe("url");
        }
        expect(
          await evaluate(a.session, `checkForm(config.url, "invalid:account")`),
        ).toMatchObject({
          destination: { url: "", username: "" },
          fields: { url: "", username: "", password: "", passphrase: "" },
        });
        expect(
          await evaluate(a.session, "checkForm(config.url)"),
        ).toMatchObject({
          destination: {
            url: "https://dav.example.test/",
            username: "synthetic-account",
          },
          fields: { password: "", passphrase: "" },
        });
        expect(calls.length).toBe(beforeInvalid);
        await evaluate(a.session, "sync.connect(config)");
        expect(await evaluate(a.session, "sync.state.status")).toBe(
          "initial-empty",
        );
        await evaluate(a.session, "sync.sync(true)");
        expect(await evaluate(a.session, "sync.state.status")).toBe("ready");
        expect(calls.some((call) => call.method === "OPTIONS")).toBe(true);
        const ciphertext = files.get(
          "https://dav.example.test/conversations/wanmo-snapshot-v1.bin",
        )!;
        expect(Buffer.from(ciphertext.body, "base64").toString()).not.toContain(
          "Synthetic conversation",
        );
        await evaluate(b.session, "sync.connect(config)");
        expect(await evaluate(b.session, "sync.state.status")).toBe(
          "initial-remote",
        );
        await evaluate(b.session, "sync.merge()");
        expect(await evaluate(b.session, "sync.state.status")).toBe("review");
        await evaluate(b.session, "sync.uploadReviewed()");
        expect(await evaluate(b.session, "sync.state.status")).toBe("ready");
        await evaluate(a.session, "sync.setAuto(true); sync.sync()");
        expect(
          await evaluate(
            a.session,
            "({status:sync.state.status,auto:sync.state.auto})",
          ),
        ).toEqual({ status: "conflict", auto: false });
        const before = calls.length;
        await evaluate(b.session, "sync.sync()");
        expect(await evaluate(b.session, "sync.state.status")).toBe("skipped");
        expect(
          calls
            .slice(before)
            .some((call) => call.method === "GET" || call.method === "PUT"),
        ).toBe(false);
        for (const failure of ["401", "no-cors", "no-etag", "redirect"]) {
          mode = failure;
          await evaluate(b.session, "sync.connect(config)");
          expect(await evaluate(b.session, "sync.state.status")).toBe("error");
          expect(await evaluate(b.session, "sync.state.auto")).toBe(false);
        }
        expect(
          calls.every(
            (call) => new URL(call.url).hostname === "dav.example.test",
          ),
        ).toBe(true);
        mode = "ok";
        await evaluate(
          b.session,
          "sync.connect({...config,passphrase:'incorrect-passphrase'})",
        );
        expect(await evaluate(b.session, "sync.state.error")).toBe("decrypt");
        await evaluate(
          b.session,
          "sync.connect({...config,url:'http://dav.example.test/'})",
        );
        expect(await evaluate(b.session, "sync.state.error")).toBe("url");
      } finally {
        await send("Target.disposeBrowserContext", {
          browserContextId: a.context,
        });
        await send("Target.disposeBrowserContext", {
          browserContextId: b.context,
        });
      }
    }, 30_000);
  },
);
