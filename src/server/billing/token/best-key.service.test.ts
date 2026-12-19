import { test, expect } from "bun:test";
test("concurrent first visits create one key and never create on failed or disabled listings", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
import { mock } from "bun:test";
import assert from "node:assert/strict";
let items=[],created=0,ok=true;
mock.module("@/server/env",()=>({serverEnv:{}}));
mock.module("@/openapi",()=>({
searchTokens:async()=>({data:{success:ok,data:{items}}}),
addToken:async()=>{items.push({id:++created,name:"Wanmo Chat",status:1,group:"auto"});return {data:{success:true}}},
getTokenKey:async()=>({data:{data:{key:"demo"}}}),
}));
mock.module("@/server/models/pricing/pricing.service",()=>({getModelByName:async()=>null}));
mock.module("@/server/constants",()=>({bffServiceHeader:()=>({}),cookieString:()=>null,clientStoreApiKey:()=>null}));
const {starterKey}=await import("./src/server/billing/token/best-key.service");
const run=()=>starterKey({"New-Api-User":"1",Authorization:"demo"});
await Promise.all([run(),run()]);
assert.equal((await run()).key,"demo");
items[0].status=2;
assert.equal((await run()).key,null);
items=[];ok=false;
await assert.rejects(run);
assert.equal(created,1);`,
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
