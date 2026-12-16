import { getCorsHeaders } from "@/lib/api-utils";
import {
  buildAuthCookie,
  createSessionToken,
  verifyLoginPassword,
} from "@/lib/password-auth";

export const runtime = "nodejs";

/**
 * 密码登录：校验通过后写入 HttpOnly 签名 Cookie。
 */
export async function POST(request) {
  const corsHeaders = getCorsHeaders(request.headers.get("origin") || "");

  let body = null;
  try {
    body = await request.json();
  } catch {
    // 非法 JSON 按空密码处理
  }
  const password = typeof body?.password === "string" ? body.password : "";

  if (!password) {
    return Response.json(
      { code: 400, msg: "请输入密码" },
      { status: 400, headers: corsHeaders }
    );
  }

  if (!(await verifyLoginPassword(password))) {
    return Response.json(
      { code: 401, msg: "密码错误" },
      { status: 401, headers: corsHeaders }
    );
  }

  const token = await createSessionToken();
  return Response.json(
    { code: 200, msg: "登录成功" },
    {
      status: 200,
      headers: {
        ...corsHeaders,
        "Set-Cookie": buildAuthCookie(request, token),
        "Cache-Control": "no-store",
      },
    }
  );
}
