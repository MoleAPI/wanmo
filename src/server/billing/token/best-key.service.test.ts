import { test, expect } from "bun:test";
test("concurrent first visits create one key and never create on failed or disabled listings", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
import { mock } from "bun:test";
import assert from "node:assert/strict";
let items=[],created=0,ok=true,requests=[];
globalThis.fetch=async (url,options)=>{
  requests.push([url.pathname,options.headers.Authorization,options.cache]);
  return Response.json({data:[{id:"allowed"}]});
};
mock.module("@/server/env",()=>({serverEnv:{}}));
mock.module("@/openapi",()=>({
searchTokens:async()=>({data:{success:ok,data:{items}}}),
addToken:async()=>{items.push({id:++created,name:"Wanmo Chat",status:1,group:"auto"});return {data:{success:true}}},
getTokenKey:async()=>({data:{data:{key:"demo"}}}),
}));
mock.module("@/server/models/pricing/pricing.service",()=>({getModelByName:async()=>null}));
mock.module("@/server/constants",()=>({upstreamApiUrl:"https://gateway.example",bffServiceHeader:()=>({}),cookieString:()=>"example"}));
mock.module("@/lib/utils/session-cookie",()=>({verifyUserId:async()=>1}));
const {starterKey,resolveChatCredentials}=await import("./src/server/billing/token/best-key.service");
const run=()=>starterKey({"New-Api-User":"1",Authorization:"demo"});
const [setup] = await Promise.all([run(),run()]);
assert.deepEqual(setup.models,["allowed"]);
assert.deepEqual(requests,[["/v1/models","Bearer sk-demo","no-store"]]);
globalThis.fetch=async()=>Response.json({data:[]});
assert.deepEqual((await run()).models,[]);
globalThis.fetch=async()=>new Response(null,{status:503});
assert.deepEqual(await run(),{key:"demo",created:false,models:null});
const prefs={"client-store":{value:{apiKey:"obsolete"}}};
items[0].prompt_cache="off";
assert.equal((await resolveChatCredentials(prefs)).disablePromptCache,true);
items[0].prompt_cache="";
assert.deepEqual(await resolveChatCredentials(prefs),{apiKey:"sk-demo",disablePromptCache:false});
items[0].status=2;
assert.equal((await run()).key,null);
items=[];ok=false;
await assert.rejects(run);
assert.equal(created,1);`,
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
