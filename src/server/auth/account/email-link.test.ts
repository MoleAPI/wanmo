import { expect, test } from "bun:test";

test("email login binds proofs to the initiating browser and keeps credentials server-side", () => {
  // Isolate the gateway stub and session signing config.
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import assert from "node:assert/strict";
    process.env.SESSION_SECRET = crypto.randomUUID();
    process.env.INTERNAL_API_URL = "https://gateway.example";
    const { authRoute } = await import("./src/server/auth/account/route");
    const notice = {terms_locale:"en",terms_version:"2026-10-20",terms_text:"Sign in to accept the terms."};
    const flow = crypto.randomUUID();
    const calls = [];
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body);
      calls.push(body);
      const ok = data => Response.json({success:true,data});
      if (url.endsWith("/email-link?turnstile=sample")) {
        for (const [key,value] of Object.entries(notice)) assert.equal(body[key],value);
        return ok({flow_token:flow});
      }
      assert.ok(!("aff_code" in body || "attribution" in body));
      for (const key of Object.keys(notice)) assert.ok(!(key in body));
      assert.ok(url.endsWith("/email-link/verify"));
      assert.equal(body.flow_token,flow);
      if (body.link_secret) return ok({require_verification:true,flow_token:"next-step",methods:[]});
      if (body.code === "000123") return ok({user:{id:1},access_token:crypto.randomUUID()});
      return Response.json({success:false,error:{code:"email_link_invalid"}});
    };
    const post = (body, cookie="", path="/verify") => authRoute.handle(
      new Request("https://site.example/account/login/email-link"+path, {
        method:"POST", headers:{"content-type":"application/json",cookie},body:JSON.stringify(body)
      }));
    const signup = {email:"user@example.com",locale:"en",turnstile:"sample",...notice};
    const attr = encodeURIComponent(JSON.stringify({v:1,first:{utm_source:"Newsletter"}}));
    const request = await post(signup,"aff=referral; wanmo_attr="+attr,"");
    assert.deepEqual(await request.json(),{success:true});
    assert.equal(calls[0].aff_code, "referral");
    assert.equal(calls[0].attribution.first.utm_source, "newsletter");
    assert.equal(calls[0].attribution.last.utm_source, "newsletter");
    const header = request.headers.get("set-cookie");
    for (const part of ["HttpOnly","Secure","SameSite=Lax","Max-Age=900","Path=/api/auth/account/login/email-link/verify"])
      assert.ok(header.includes(part),part);
    const cookie = header.split(";")[0];
    assert.equal((await (await post({link_secret:"link"})).json()).code,"missing_flow");
    assert.equal(calls.length,1);
    assert.deepEqual(await (await post(signup,"wanmo_attr=invalid","")).json(),{success:true});
    assert.ok(!("aff_code" in calls[1] || "attribution" in calls[1]));
    assert.equal((await (await post({code:"111111"},cookie)).json()).code,"email_link_invalid");
    for(const code of ["1234","0012"]){
      assert.equal((await post(signup,"aff="+code,"")).status,200);
      assert.equal(calls.at(-1).aff_code,code);
    }
    const challenge = await post({link_secret:"link"},cookie);
    assert.deepEqual(await challenge.json(),{success:true,challenge:{flow_token:"next-step",methods:[]}});
    const session = await post({code:"000123"},cookie);
    assert.ok(session.headers.get("content-type")?.startsWith("application/json"));
    assert.deepEqual(await session.json(),{success:true,userId:1});
    assert.ok(session.headers.get("set-cookie").includes("Max-Age=0"));
  `,
    ],
    { cwd: import.meta.dir + "/../../../.." },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}, 30000);
