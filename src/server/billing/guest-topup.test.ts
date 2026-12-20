import { expect, test } from "bun:test";

test("guest checkout scopes the claim to its browser and signs in only a paid new account", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import assert from "node:assert/strict";
    process.env.SESSION_SECRET = crypto.randomUUID();
    process.env.INTERNAL_API_URL = "https://gateway.example";
    const origin = process.env.NEXT_PUBLIC_URL = "https://site.example";
    const { guestTopUpRoute } = await import("./src/server/billing/guest-topup");
    const draft = {amount: 10,email:"user@example.com"};
    const proof = {trade_no:"order",claim_token:crypto.randomUUID()};
    const pay_link = "https://checkout.example/pay";
    let order, reply;
    const claims = [];
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body);
      const ok = data => Response.json({success:true,data});
      if(url.endsWith("/stripe?turnstile=verified")){
        order = body;
        return ok({...proof,pay_link});
      }
      assert.ok(url.endsWith("/claim"));
      assert.equal(new Headers(opts.headers).get("origin"),origin);
      assert.equal(new Headers(opts.headers).get("cookie"),"");
      claims.push(body);
      return ok(reply);
    };
    const post = (path,body,cookie="",source=origin) => guestTopUpRoute.handle(
      new Request(origin+"/guest/"+path,{method:"POST",headers:{origin:source,"content-type":"application/json",cookie},body:JSON.stringify(body)}));
    const fields = {...draft,locale:"en",turnstile:"verified",terms_locale:"en"};
    assert.equal((await post("stripe",fields,"","https://other.example")).status,403);
    assert.equal(order,undefined);
    const res = await post("stripe",fields,"aff=0012");
    assert.deepEqual(await res.json(),{pay_link});
    assert.equal(order.aff_code,"0012");
    assert.equal(order.terms_locale,"en");
    const redirect = new URL(order.success_url);
    assert.equal(redirect.origin,origin);
    const ref = redirect.searchParams.get("guest");
    assert.ok(ref);
    assert.equal(order.cancel_url,origin+redirect.pathname+"?cancel_guest="+ref);
    const header = res.headers.get("set-cookie");
    for(const part of ["HttpOnly","Secure","SameSite=Lax","Path=/api/billing/guest/claim/"+ref])assert.ok(header.includes(part),part);
    const cookie = header.split(";")[0];
    const claim = (cancel=false,flow=ref,binding=cookie) => post("claim/"+flow,{cancel},binding);
    const login = {status:"login_required",paid:false};
    assert.equal((await post("claim/"+ref,{cancel:false},cookie,"https://other.example")).status,403);
    assert.deepEqual(await (await claim(false,ref,"")).json(),login);
    assert.deepEqual(await (await claim(false,crypto.randomUUID())).json(),login);
    assert.deepEqual(await (await claim(true)).json(),{status:"cancel",...draft});
    assert.equal(claims.length,0);
    reply={status:"pending",paid:false};
    assert.deepEqual(await (await claim()).json(),{status:"pending"});
    assert.deepEqual(claims[0],proof);
    for(const paid of [false,true]){
      reply={...login,paid};
      const existing=await claim();
      assert.deepEqual(await existing.json(),paid?{...reply,email:draft.email}:login);
      assert.equal(existing.headers.get("set-cookie"),null);
    }
    reply={status:"ok",paid:false,user:{id:9},access_token:crypto.randomUUID()};
    assert.equal((await claim()).status,502);
    reply.paid=true;
    const session = await claim();
    assert.deepEqual(await session.json(),{status:"ok",id:9,order:proof.trade_no});
    assert.ok(session.headers.get("set-cookie").includes(reply.access_token));
  `,
    ],
    { cwd: import.meta.dir + "/../../.." },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}, 30000);
