import { expect, test } from "bun:test";

test("payment proxies preserve the session, return origin and order ownership", async () => {
  process.env.SESSION_SECRET ||= "billing-fixture-".repeat(3);
  const { billingRoute } = await import("@/server/billing/core/route");
  const { signUserId } = await import("@/lib/utils/session-cookie");
  const { ACCESS_TOKEN_COOKIE, NEW_API_USER, USER_ID_COOKIE } =
    await import("@/lib/config/constants");
  const { env } = await import("@/lib/config/env");
  const owner = await signUserId(17);
  const otherUser = await signUserId(18);
  const calls: { path: string; body: unknown }[] = [];
  const params = {
    money: "12.50",
    sign: "unchanged+&=/",
    name: "余额 & 充值",
    return_url: "https://site.example/billing",
  };
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      const url = new URL(String(input));
      const headers = new Headers(options?.headers);
      const user = headers.get(NEW_API_USER);
      expect(headers.get("x-return-base")).toBe(env.siteOrigin);
      const body = options?.body ? JSON.parse(String(options.body)) : null;
      calls.push({ path: url.pathname, body });
      if (!headers.get("authorization") || !user)
        return Response.json({ message: "Unauthorized" }, { status: 401 });
      if (url.pathname.endsWith("/status")) {
        expect(options?.cache).toBe("no-store");
        expect(url.searchParams.get("trade_no")).toBe("trade+1&2");
        return Response.json(
          user === "17"
            ? {
                message: "success",
                data: { trade_no: "trade+1&2", status: "success" },
              }
            : { success: false, message: "Order not found" },
        );
      }
      if (url.pathname === "/api/user/lantu/pay")
        return Response.json({
          success: false,
          message: "Payment unavailable",
        });
      if (url.pathname.endsWith("/amount"))
        return Response.json({ success: true, message: "", data: "12.50" });
      return Response.json({
        success: true,
        message: "",
        data: { url: "https://pay.example/submit", params },
      });
    },
    fetchBefore,
  );
  function call(path: string, user?: string, body?: object) {
    return billingRoute.handle(
      new Request(`http://localhost/core/${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          "content-type": "application/json",
          "x-return-base": "https://spoofed.example",
          [NEW_API_USER]: "17",
          ...(user && {
            cookie: `${ACCESS_TOKEN_COOKIE}=fixture-token; ${USER_ID_COOKIE}=${user}`,
          }),
        },
        body: body && JSON.stringify(body),
      }),
    );
  }
  try {
    const path = "lantu-status?trade_no=trade%2B1%262";
    expect((await call(path)).status).toBe(401);
    expect(await (await call(path, otherUser)).json()).toEqual({
      success: false,
      message: "Order not found",
    });
    const status = await call(path, owner);
    expect(status.headers.get("cache-control")).toBe("no-store");
    expect(await status.json()).toMatchObject({
      success: true,
      data: { trade_no: "trade+1&2", status: "success" },
    });
    const invalid = await call("lantu-pay", owner, {
      amount: 1.5,
      client: "native",
    });
    expect(invalid.status).toBe(422);
    expect(calls).toHaveLength(3);
    expect(
      await (
        await call("lantu-pay", owner, { amount: 2, client: "native" })
      ).json(),
    ).toEqual({ success: false, message: "Payment unavailable" });

    for (const provider of ["lantu", "epay", "stripe", "nowpayments"]) {
      expect(
        await (await call(`${provider}-amount`, owner, { amount: 2 })).json(),
      ).toMatchObject({ success: true, data: "12.50" });
    }
    const topup = { amount: 2, payment_method: "alipay" };
    const sub = { plan_id: 3, payment_method: "wxpay" };
    expect(await (await call("epay-pay", owner, topup)).json()).toMatchObject({
      data: { params },
    });
    expect(
      await (await call("subscription/epay-pay", owner, sub)).json(),
    ).toMatchObject({
      data: { params },
    });
    expect(calls.slice(4)).toEqual([
      { path: "/api/user/lantu/amount", body: { amount: 2 } },
      { path: "/api/user/amount", body: { amount: 2 } },
      {
        path: "/api/user/stripe/amount",
        body: { amount: 2, payment_method: "stripe" },
      },
      {
        path: "/api/user/nowpayments/amount",
        body: { amount: 2, payment_method: "nowpayments" },
      },
      { path: "/api/user/pay", body: topup },
      { path: "/api/subscription/epay/pay", body: sub },
    ]);
    for (const need_invoice of [false, true]) {
      for (const provider of ["epay", "lantu"]) {
        await call(`${provider}-amount`, owner, { amount: 1000, need_invoice });
        expect(calls.at(-1)?.body).toEqual({ amount: 1000, need_invoice });
        const body =
          provider === "epay"
            ? { amount: 1000, payment_method: "alipay", need_invoice }
            : { amount: 1000, client: "native", need_invoice };
        await call(`${provider}-pay`, owner, body);
        expect(calls.at(-1)?.body).toEqual(body);
      }
    }
    expect((await call("epay-amount", owner, { amount: 10001 })).status).toBe(
      422,
    );
    expect(
      (
        await call("lantu-pay", owner, {
          amount: 1000,
          client: "native",
          need_invoice: "yes",
        })
      ).status,
    ).toBe(422);
  } finally {
    globalThis.fetch = fetchBefore;
  }
});
