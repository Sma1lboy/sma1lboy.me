/**
 * 文章的浏览数和点赞。POST /api/blog-stats  { slug, liked?: boolean }
 *   每次调用都记一次浏览:同一个访客(IP + User-Agent)24 小时内只算一次。
 *   带 liked 时把这个访客的点赞设成该状态。
 * 返回 { views, likes, liked }。Redis 里只存访客的加盐哈希,不存 IP 原文。
 */
export const config = { runtime: "edge" };

const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

const DAY_SECONDS = 86400;
// ponytail: 只校验 slug 的形状,不校验文章是否存在;有人刷假 slug 占空间时改成白名单
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|monitor/i;

async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  const rows = (await res.json()) as { result?: unknown; error?: string }[];
  const failed = rows.find((r) => r.error);
  if (failed) throw new Error(failed.error);
  return rows.map((r) => r.result);
}

async function visitorId(req: Request): Promise<string> {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for") ?? "";
  const ua = req.headers.get("user-agent") ?? "";
  // 用 Redis token 当盐:IPv4 只有 43 亿个,不加盐的哈希能被穷举回 IP
  const bytes = new TextEncoder().encode(`${TOKEN}|${ip.split(",")[0].trim()}|${ua}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "POST only" }, { status: 405 });
  if (!URL_ || !TOKEN) return Response.json({ error: "storage not configured" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { slug?: unknown; liked?: unknown } | null;
  const slug = body?.slug;
  if (typeof slug !== "string" || !SLUG.test(slug)) {
    return Response.json({ error: "bad slug" }, { status: 400 });
  }

  const id = await visitorId(req);
  const viewsKey = `blog:views:${slug}`;
  const likesKey = `blog:likes:${slug}`;

  if (!BOT.test(req.headers.get("user-agent") ?? "bot")) {
    const [fresh] = await redis([["SET", `blog:seen:${slug}:${id}`, 1, "NX", "EX", DAY_SECONDS]]);
    if (fresh === "OK") await redis([["INCR", viewsKey]]);
  }

  const write =
    typeof body?.liked === "boolean" ? [[body.liked ? "SADD" : "SREM", likesKey, id]] : [];
  const results = await redis([
    ...write,
    ["GET", viewsKey],
    ["SCARD", likesKey],
    ["SISMEMBER", likesKey, id],
  ]);
  const [views, likes, liked] = results.slice(write.length);

  return Response.json(
    { views: Number(views ?? 0), likes: Number(likes), liked: liked === 1 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
