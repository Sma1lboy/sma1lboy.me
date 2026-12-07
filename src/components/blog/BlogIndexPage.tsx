import { useEffect, useMemo, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { formatBlogDate, getPublishedPosts } from "@/lib/blog";
import { BlogShell } from "./BlogShell";
import { useBlogLang } from "./lang";
import { BLOG_CAPS, BLOG_PALETTE, BLOG_PAPER } from "./tokens";

const PIXEL_COLS = 48;
const PIXEL_LEVELS = 4;

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** 封面缩到 48 列、按亮度反相压成 4 级墨色,白底棚拍图在深底上就不再是一块白板。 */
function PixelCover({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const w = PIXEL_COLS;
      const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      const frame = ctx.getImageData(0, 0, w, h);
      const px = frame.data;
      const paper = hexToRgb(BLOG_PALETTE.paper);
      const ink = hexToRgb(BLOG_PALETTE.ink);
      const lum = new Float32Array(w * h);
      let lo = 1;
      let hi = 0;
      for (let i = 0; i < lum.length; i++) {
        const o = i * 4;
        lum[i] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
        lo = Math.min(lo, lum[i]);
        hi = Math.max(hi, lum[i]);
      }
      const steps = PIXEL_LEVELS - 1;
      for (let i = 0; i < lum.length; i++) {
        // 拉满对比度再反相:最亮的底色落到纸色,最暗的物体落到墨色;开方把浅灰的物体提亮
        const level = Math.round(Math.sqrt((hi - lum[i]) / (hi - lo || 1)) * steps) / steps;
        for (let c = 0; c < 3; c++) px[i * 4 + c] = paper[c] + (ink[c] - paper[c]) * level;
      }
      ctx.putImageData(frame, 0, 0);
    };
    // ponytail: 拉的是原始封面(约 300KB)再在浏览器里缩;文章多了改成 sync-blog 时预生成小图
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="no-dark-filter w-24 shrink-0 self-center sm:w-36"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

export default function BlogIndexPage() {
  const lang = useBlogLang();
  const posts = useMemo(() => getPublishedPosts(lang), [lang]);

  useEffect(() => {
    const prev = document.title;
    document.title = "Writing — sma1lboy.me";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <BlogShell
      backTo="/"
      backLabel="sma1lboy.me"
      sectionLabel="BLOG(1)"
      rightMeta={<span>{posts.length} ARTICLES</span>}
      footerPath="sma1lboy.me/blog"
    >
      <ul className="mx-auto max-w-[760px] py-12 sm:py-20">
        {posts.map((post) => (
          <li key={post.slug} className="border-b border-dashed border-[var(--rule)]">
            <Link
              to="/blog/$slug"
              params={{ slug: post.slug }}
              className="group flex items-start gap-6 py-6"
            >
              <div className="min-w-0 flex-1">
                <time
                  dateTime={post.date}
                  className={`tabular-nums ${BLOG_CAPS}`}
                  style={{ color: BLOG_PAPER.dim }}
                >
                  {formatBlogDate(post.date)}
                </time>
                <h2 className="mt-1.5 text-[16px] leading-[1.4] font-bold transition-colors group-hover:text-[var(--red)] sm:text-[17px]">
                  {post.title}
                </h2>
                {post.subtitle && (
                  <p className="mt-1.5 leading-[1.6]" style={{ color: BLOG_PAPER.dim }}>
                    {post.subtitle}
                  </p>
                )}
              </div>
              {post.cover && <PixelCover src={post.cover} />}
            </Link>
          </li>
        ))}
      </ul>
    </BlogShell>
  );
}
