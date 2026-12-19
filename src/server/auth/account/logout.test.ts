import { expect, test } from "bun:test";

test("logout validates origin and revokes the session before clearing cookies", () => {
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
    const {authRoute} = await import("./src/server/auth/account/route");
    const token = crypto.randomUUID();
    const refresh = "new_api_refresh=" + crypto.randomUUID();
    let calls = 0;
    globalThis.fetch = async (url, opts) => {
      if (url.endsWith("/user/login")) return Response.json({
        success:true, data:{access_token:token,user:{id:1}}
      },{headers:{"set-cookie":refresh+"; Path=/api/user/auth; HttpOnly; Secure; Max-Age=900; SameSite=Strict"}});
      calls++;
      assert.ok(url.endsWith("/user/auth/logout"));
      assert.equal(opts.method,"POST");
      assert.equal(opts.headers.Origin,origin);
      assert.equal(opts.headers.cookie,refresh);
      if (calls === 1) assert.equal(opts.headers.Authorization,"Bearer "+token);
      else assert.equal(opts.headers.Authorization,undefined);
      return Response.json({success:true});
    };
    const login = await authRoute.handle(new Request(origin+"/account/login", {
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({username:"demo",password:crypto.randomUUID()})
    }));
    const header = login.headers.getSetCookie().find(s=>s.startsWith(refresh));
    for (const part of ["HttpOnly","Secure","SameSite=Strict","Max-Age=900","Path=/api/auth/account/logout"])
      assert.ok(header?.includes(part),part);
    const logout = (headers) => authRoute.handle(new Request(origin+"/account/logout", {method:"POST",headers}));
    const cookie = "access_token="+token+"; "+refresh+"; theme=dark";
    for (const invalid of [{},{origin:"null"},{origin:"https://other.example"},{origin:origin+", "+origin}])
      assert.equal((await logout({cookie,...invalid})).status,403);
    assert.equal(calls,0);
    for (const value of [cookie,refresh]) {
      const response = await logout({origin,cookie:value});
      assert.equal(response.status,200);
      const cleared = response.headers.getSetCookie();
      for (const name of ["access_token","user-id","new_api_refresh"])
        assert.ok(cleared.some(s=>s.startsWith(name+"=")&&s.includes("Max-Age=0")),name);
      assert.ok(!cleared.some(s=>s.startsWith("theme=")));
    }
    assert.equal(calls,2);
  `,
    ],
    { cwd: import.meta.dir + "/../../../.." },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}, 30000);
