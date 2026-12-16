import { queryStats } from "@/lib/analytics";
import { getCorsHeaders } from "@/lib/api-utils";

export const runtime = "nodejs";

/**
 * 解析行为统计接口（只读）。
 * 鉴权：需携带 Authorization: Bearer <STATS_API_KEY>；未配置 STATS_API_KEY 时返回 403。
 * 返回：按平台 / 按天（近 14 天）聚合 + 总量 / 独立访客（IP 匿名哈希）/ 独立链接数。
 */
export async function GET(request) {
  const corsHeaders = getCorsHeaders(request.headers.get("origin") || "");

  const statsKey = process.env.STATS_API_KEY;
  if (!statsKey) {
    return Response.json(
      { code: 403, msg: "统计接口未启用" },
      { status: 403, headers: corsHeaders }
    );
  }

  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token !== statsKey) {
    return Response.json(
      { code: 401, msg: "未授权访问" },
      { status: 401, headers: corsHeaders }
    );
  }

  const stats = await queryStats();
  if (!stats) {
    return Response.json(
      { code: 500, msg: "统计数据库未配置或查询失败" },
      { status: 500, headers: corsHeaders }
    );
  }

  return Response.json({ code: 200, msg: "ok", data: stats }, { headers: corsHeaders });
}
