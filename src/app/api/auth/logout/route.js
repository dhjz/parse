import { getCorsHeaders } from "@/lib/api-utils";
import { buildClearAuthCookie } from "@/lib/password-auth";

export const runtime = "nodejs";

/**
 * 退出登录：清除会话 Cookie。
 */
export async function POST(request) {
  const corsHeaders = getCorsHeaders(request.headers.get("origin") || "");

  return Response.json(
    { code: 200, msg: "已退出登录" },
    {
      status: 200,
      headers: {
        ...corsHeaders,
        "Set-Cookie": buildClearAuthCookie(request),
        "Cache-Control": "no-store",
      },
    }
  );
}
