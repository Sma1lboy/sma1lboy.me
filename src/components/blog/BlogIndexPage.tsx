import { useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { formatBlogDate, getPublishedPosts } from "@/lib/blog";
import { BlogShell } from "./BlogShell";
import { BLOG_CAPS, BLOG_PAPER } from "./tokens";

export default function BlogIndexPage() {
  const posts = useMemo(() => getPublishedPosts(), []);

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
      <ul className="mx-auto max-w-[680px] py-12 sm:py-20">
        {posts.map((post) => (
          <li key={post.slug} className="border-b border-dashed border-[var(--rule)]">
            <Link to="/blog/$slug" params={{ slug: post.slug }} className="group block py-6">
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
            </Link>
          </li>
        ))}
      </ul>
    </BlogShell>
  );
}
