import { expect, test } from "bun:test";

test("logout rejects untrusted origins and clears local sessions even when revocation fails", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import assert from "node:assert/strict";
    const origin = "https://site.example";
    process.env.NEXT_PUBLIC_URL = origin;
    process.env.INTERNAL_API_URL = "https://gateway.example";
    process.env.SESSION_SECRET = crypto.randomUUID();
    process.env.EDGE_SESSION_SECRET = crypto.randomUUID();
    const {authRoute} = await import("./src/server/auth/account/route");
    const token = crypto.randomUUID();
    const refresh = "new_api_refresh=" + crypto.randomUUID();
    const calls = [];
    globalThis.fetch = async (url, opts) => {
      if (url.endsWith("/user/login")) return Response.json({
        success:true, data:{access_token:token,user:{id:1}}
      },{headers:{"set-cookie":refresh+"; Path=/api/user/auth; HttpOnly; Secure; Max-Age=900; SameSite=Strict"}});
      calls.push({url,...opts});
      if (calls.length === 3) return Response.json({success:false},{status:401});
      if (calls.length === 4) return Response.json({success:false});
      if (calls.length === 5) throw new Error("Network failure");
      return Response.json({success:true});
    };
    const login = await authRoute.handle(new Request(origin+"/account/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({username:"demo",password:crypto.randomUUID()})
    }));
    const header = login.headers.getSetCookie().find(s=>s.startsWith(refresh));
    for (const name of ["access_token","user-id","edge-session"]) {
      const issued = login.headers.getSetCookie().find(s=>s.startsWith(name+"="));
      for (const part of ["HttpOnly","Secure","SameSite=Lax"])
        assert.ok(issued?.includes(part),name+" "+part);
    }
    for (const part of ["HttpOnly","Secure","SameSite=Strict","Max-Age=900","Path=/api/auth/account/logout"])
      assert.ok(header?.includes(part),part);
    const logout = (headers) => authRoute.handle(new Request(origin+"/account/logout", {method:"POST",headers}));
    const cookie = "access_token="+token+"; "+refresh+"; theme=dark";
    for (const invalid of [{},{origin:"null"},{origin:"https://other.example"},{origin:origin+", "+origin}])
    {
      const denied = await logout({cookie,...invalid});
      assert.equal(denied.status,403);
      assert.deepEqual(denied.headers.getSetCookie(),[]);
    }
    assert.equal(calls.length,0);
    for (const value of [cookie,refresh,cookie,cookie,cookie]) {
      const response = await logout({origin,cookie:value});
      assert.equal(response.status,200);
      assert.equal((await response.json()).success,true);
      const call = calls.at(-1);
      assert.ok(call.url.endsWith("/user/auth/logout"));
      assert.equal(call.method,"POST");
      assert.equal(call.headers.Origin,origin);
      assert.equal(call.headers.cookie,refresh);
      assert.equal(call.headers.Authorization,value === cookie ? "Bearer "+token : undefined);
      const cleared = response.headers.getSetCookie();
      for (const name of ["access_token","user-id","new_api_refresh"])
        assert.ok(cleared.some(s=>s.startsWith(name+"=")&&s.includes("Max-Age=0")),name);
      assert.ok(!cleared.some(s=>s.startsWith("theme=")));
    }
    assert.equal(calls.length,5);
  `,
    ],
    { cwd: import.meta.dir + "/../../../.." },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}, 30000);
