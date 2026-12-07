import { useEffect, useState } from "react";
import { BLOG_CAPS, BLOG_PAPER } from "./tokens";

interface Stats {
  views: number;
  likes: number;
  liked: boolean;
}

async function postStats(slug: string, liked?: boolean): Promise<Stats> {
  const res = await fetch("/api/blog-stats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, liked }),
  });
  if (!res.ok) throw new Error(`blog-stats ${res.status}`);
  return res.json();
}

/** 文末的点赞按钮和浏览数。接口不可用(本地 vite、存储没配)时整块不渲染。 */
export function PostStats({ slug }: { slug: string }) {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let alive = true;
    setStats(null);
    postStats(slug)
      .then((s) => alive && setStats(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [slug]);

  if (!stats) return null;

  const toggle = () => {
    const liked = !stats.liked;
    const before = stats;
    setStats({ ...stats, liked, likes: stats.likes + (liked ? 1 : -1) });
    postStats(slug, liked)
      .then(setStats)
      .catch(() => setStats(before));
  };

  return (
    <div className={`mt-14 flex items-center gap-[2ch] ${BLOG_CAPS}`}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={stats.liked}
        className="cursor-pointer border px-3 py-1.5 tabular-nums transition-colors hover:border-[var(--red)] hover:text-[var(--red)]"
        style={{
          borderColor: stats.liked ? BLOG_PAPER.red : BLOG_PAPER.rule,
          color: stats.liked ? BLOG_PAPER.red : BLOG_PAPER.ink,
        }}
      >
        {stats.liked ? "♥" : "♡"} {stats.likes} {stats.likes === 1 ? "like" : "likes"}
      </button>
      <span className="tabular-nums" style={{ color: BLOG_PAPER.dim }}>
        {stats.views} {stats.views === 1 ? "view" : "views"}
      </span>
    </div>
  );
}
