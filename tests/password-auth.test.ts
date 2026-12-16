// @ts-nocheck
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getLoginPassword,
  verifyLoginPassword,
  createSessionToken,
  verifySessionToken,
} from "@/lib/password-auth";
import { POST as loginPOST } from "@/app/api/auth/login/route";
import { GET as sessionGET } from "@/app/api/auth/session/route";
import { POST as logoutPOST } from "@/app/api/auth/logout/route";
import { createApiHandler } from "@/lib/api-middleware";
import * as apiUtils from "@/lib/api-utils";

// 默认密码的 Base64 形式（与实现保持一致的口径校验，不落明文）
const EXPECTED_DEFAULT = Buffer.from("ZGhqMTIzNDU2", "base64").toString("utf8");

const originalEnv = {
  LOGIN_PASSWORD: process.env.LOGIN_PASSWORD,
  ACCESS_PASSWORD: process.env.ACCESS_PASSWORD,
  VITEST: process.env.VITEST,
};

afterEach(() => {
  if (originalEnv.LOGIN_PASSWORD === undefined) delete process.env.LOGIN_PASSWORD;
  else process.env.LOGIN_PASSWORD = originalEnv.LOGIN_PASSWORD;
  if (originalEnv.ACCESS_PASSWORD === undefined) delete process.env.ACCESS_PASSWORD;
  else process.env.ACCESS_PASSWORD = originalEnv.ACCESS_PASSWORD;
  if (originalEnv.VITEST === undefined) delete process.env.VITEST;
  else process.env.VITEST = originalEnv.VITEST;
  vi.restoreAllMocks();
});

describe("密码配置", () => {
  it("未配置环境变量时使用内置 Base64 默认密码", async () => {
    delete process.env.LOGIN_PASSWORD;
    delete process.env.ACCESS_PASSWORD;
    expect(getLoginPassword()).toBe(EXPECTED_DEFAULT);
    expect(await verifyLoginPassword(EXPECTED_DEFAULT)).toBe(true);
    expect(await verifyLoginPassword("wrong-password")).toBe(false);
  });

  it("配置 LOGIN_PASSWORD 后覆盖默认密码", async () => {
    process.env.LOGIN_PASSWORD = "custom-password-001";
    expect(getLoginPassword()).toBe("custom-password-001");
    expect(await verifyLoginPassword("custom-password-001")).toBe(true);
    expect(await verifyLoginPassword(EXPECTED_DEFAULT)).toBe(false);
  });

  it("兼容 ACCESS_PASSWORD 变量名", () => {
    delete process.env.LOGIN_PASSWORD;
    process.env.ACCESS_PASSWORD = "alias-password-002";
    expect(getLoginPassword()).toBe("alias-password-002");
  });
});

describe("会话签名 Cookie", () => {
  it("生成的 token 可通过校验，篡改或换密码后失效", async () => {
    const token = await createSessionToken("secret-a");
    expect(await verifySessionToken(token, "secret-a")).toBe(true);
    expect(await verifySessionToken(token, "secret-b")).toBe(false);
    expect(await verifySessionToken(`${token}x`, "secret-a")).toBe(false);
    expect(await verifySessionToken("v1.bad", "secret-a")).toBe(false);
  });

  it("过期 token 无效", async () => {
    const token = await createSessionToken("secret-a", -1);
    expect(await verifySessionToken(token, "secret-a")).toBe(false);
  });
});

describe("登录 / 会话 / 退出接口", () => {
  beforeEach(() => {
    process.env.LOGIN_PASSWORD = "api-test-password";
  });

  it("密码错误返回 401，密码正确返回 200 并写入 HttpOnly Cookie", async () => {
    const makeReq = (password: string) =>
      new Request("http://127.0.0.1/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });

    const wrong = await loginPOST(makeReq("bad-password"));
    expect(wrong.status).toBe(401);
    expect((await wrong.json()).msg).toContain("密码错误");

    const ok = await loginPOST(makeReq("api-test-password"));
    expect(ok.status).toBe(200);
    expect((await ok.json()).code).toBe(200);
    const setCookie = ok.headers.get("set-cookie") || "";
    expect(setCookie).toContain("parse-auth=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
  });

  it("session 接口根据 Cookie 返回登录态；logout 清除 Cookie", async () => {
    const login = await loginPOST(
      new Request("http://127.0.0.1/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "api-test-password" }),
      })
    );
    const cookie = (login.headers.get("set-cookie") || "").split(";")[0];

    const authed = await sessionGET(
      new Request("http://127.0.0.1/api/auth/session", {
        headers: { cookie },
      })
    );
    expect((await authed.json()).data.authenticated).toBe(true);

    const anon = await sessionGET(
      new Request("http://127.0.0.1/api/auth/session")
    );
    expect((await anon.json()).data.authenticated).toBe(false);

    const logout = await logoutPOST(
      new Request("http://127.0.0.1/api/auth/logout", { method: "POST" })
    );
    expect(logout.status).toBe(200);
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("解析接口登录守卫", () => {
  beforeEach(() => {
    process.env.LOGIN_PASSWORD = "guard-test-password";
    delete process.env.VITEST;
    vi.spyOn(apiUtils, "rateLimit").mockReturnValue(true);
    vi.spyOn(apiUtils, "isValidUrl").mockReturnValue(true);
    vi.spyOn(apiUtils, "sanitizeUrl").mockImplementation((url) => url);
    vi.spyOn(apiUtils, "getClientIP").mockReturnValue("203.0.113.42");
  });

  it("未登录访问 /api/parse 返回 401 且不调用解析器", async () => {
    const parseSpy = vi.fn();
    const handler = createApiHandler(parseSpy, { shouldCache: false });
    const res = await handler(
      new Request("http://127.0.0.1/api/parse?url=https://v.douyin.com/gnrPF7GJYkY/")
    );
    expect(res.status).toBe(401);
    expect((await res.json()).msg).toContain("密码登录");
    expect(parseSpy).not.toHaveBeenCalled();
  });

  it("携带有效登录 Cookie 时放行解析", async () => {
    const token = await createSessionToken("guard-test-password");
    const parseSpy = vi.fn().mockResolvedValue({ code: 200, msg: "ok" });
    const handler = createApiHandler(parseSpy, { shouldCache: false });
    const res = await handler(
      new Request("http://127.0.0.1/api/parse?url=https://v.douyin.com/gnrPF7GJYkY/", {
        headers: { cookie: `parse-auth=${encodeURIComponent(token)}` },
      })
    );
    expect(res.status).toBe(200);
    expect(parseSpy).toHaveBeenCalledTimes(1);
  });
});
