import { getCorsHeaders } from "@/lib/api-utils";
import { isAuthenticated } from "@/lib/password-auth";

export const runtime = "nodejs";

/**
 * 查询当前会话是否已通过密码登录。
 */
export async function GET(request) {
  const corsHeaders = getCorsHeaders(request.headers.get("origin") || "");
  const authenticated = await isAuthenticated(request);

  return Response.json(
    { code: 200, msg: "ok", data: { authenticated } },
    {
      status: 200,
      headers: {
        ...corsHeaders,
        "Cache-Control": "no-store",
      },
    }
  );
}
