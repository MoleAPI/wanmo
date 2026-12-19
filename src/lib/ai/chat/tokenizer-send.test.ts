import { test, expect } from "bun:test";
test("a pending tokenizer download does not block preparing a chat request", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
import {prepareChatRequest} from "./src/lib/ai/chat/pipeline/prepare.service";
import assert from "node:assert/strict";
let reached=false;
globalThis.fetch=()=>new Promise(()=>{});
await Promise.race([prepareChatRequest("fixture",{model:"deepseek-chat",messages:[]},1,{getModelInfo:async()=>{reached=true;throw Error("stop")}}).catch(()=>{}),Bun.sleep(800)]);
assert.ok(reached);`,
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
