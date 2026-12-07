import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { formatBlogDate, getPublishedPosts } from "@/lib/blog";
import { BlogShell } from "./BlogShell";
import { BLOG_CAPS, BLOG_HOVER_BG, BLOG_PAPER, BLOG_PROSE_FONT, BLOG_ROW_RULE } from "./tokens";

export default function BlogIndexPage() {
  const posts = useMemo(() => getPublishedPosts(), []);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [posts]);

  const visiblePosts = useMemo(
    () => (selectedTag ? posts.filter((p) => p.tags.includes(selectedTag)) : posts),
    [posts, selectedTag],
  );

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
      sectionLabel="BLOG(1) · LONG-FORM WRITING"
      rightMeta={<span>{posts.length} ARTICLES</span>}
      footerPath="sma1lboy.me/blog"
    >
      <section className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
        <aside className="self-start lg:sticky lg:top-10">
          <div className="flex items-baseline gap-[2ch] lg:block">
            <p
              aria-hidden="true"
              className="text-[clamp(2.4rem,6vw,5.5rem)] leading-[0.85] font-bold tracking-[-0.06em]"
              style={{ color: BLOG_PAPER.rule }}
            >
              00
            </p>
            <h1 className="text-[clamp(1.6rem,2.8vw,2.2rem)] leading-none font-bold tracking-[-0.03em] lg:mt-3">
              WRITING
            </h1>
          </div>
          <p className="mt-4 text-[13px] leading-[1.6]" style={{ color: BLOG_PAPER.dim }}>
            Long-form notes on coding agents, terminal orchestration, sandboxes, and systems
            engineering.
          </p>

          {tags.length > 0 && (
            <div className="mt-8">
              <p className={`mb-2.5 ${BLOG_CAPS}`} style={{ color: BLOG_PAPER.dim }}>
                FILTER BY TOPIC
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className={`cursor-pointer border px-2 py-1 transition-colors ${BLOG_CAPS}`}
                  style={{
                    borderColor: selectedTag === null ? BLOG_PAPER.red : BLOG_PAPER.rule,
                    color: selectedTag === null ? BLOG_PAPER.red : BLOG_PAPER.dim,
                  }}
                >
                  all ({posts.length})
                </button>
                {tags.map(([tag, count]) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : tag)}
                      className={`cursor-pointer border px-2 py-1 transition-colors ${BLOG_CAPS}`}
                      style={{
                        borderColor: active ? BLOG_PAPER.red : BLOG_PAPER.rule,
                        color: active ? BLOG_PAPER.red : BLOG_PAPER.dim,
                      }}
                    >
                      {tag} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        <div className="min-w-0">
          {visiblePosts.length === 0 ? (
            <p className="py-12" style={{ color: BLOG_PAPER.dim }}>
              No articles match this topic yet.
            </p>
          ) : (
            <div className="flex flex-col">
              {visiblePosts.map((post, idx) => (
                <article
                  key={post.slug}
                  className={`group relative -mx-3 px-3 py-8 transition-colors first:pt-0 ${BLOG_HOVER_BG} ${
                    idx < visiblePosts.length - 1 ? BLOG_ROW_RULE : ""
                  }`}
                >
                  <Link to="/blog/$slug" params={{ slug: post.slug }} className="block">
                    {post.cover && (
                      <div
                        className="mb-5 overflow-hidden border transition-colors group-hover:border-[var(--red)]"
                        style={{
                          borderColor: BLOG_PAPER.rule,
                          background: "#181715",
                        }}
                      >
                        <img
                          src={post.cover}
                          alt={post.title}
                          loading={idx === 0 ? "eager" : "lazy"}
                          className="no-dark-filter block max-h-[460px] w-full bg-white object-contain transition-transform duration-500 group-hover:scale-[1.01]"
                        />
                      </div>
                    )}

                    <div
                      className={`flex flex-wrap items-center gap-x-[1.5ch] gap-y-1 ${BLOG_CAPS}`}
                      style={{ color: BLOG_PAPER.dim }}
                    >
                      <time dateTime={post.date} className="tabular-nums">
                        {formatBlogDate(post.date)}
                      </time>
                      <span>·</span>
                      <span>{post.readingMinutes} min read</span>
                      {post.tags.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{post.tags.join(" / ")}</span>
                        </>
                      )}
                    </div>

                    <h2
                      className="mt-2.5 text-[1.4rem] leading-[1.22] font-bold tracking-[-0.025em] transition-colors group-hover:text-[var(--red)] sm:text-[1.7rem]"
                      style={{ fontFamily: BLOG_PROSE_FONT }}
                    >
                      {post.title}
                    </h2>

                    {post.subtitle && (
                      <p
                        className="mt-2.5 max-w-[64ch] text-[15px] leading-[1.6] transition-colors group-hover:text-[var(--ink)]"
                        style={{
                          color: BLOG_PAPER.dim,
                          fontFamily: BLOG_PROSE_FONT,
                        }}
                      >
                        {post.subtitle}
                      </p>
                    )}

                    <p
                      className={`mt-4 inline-flex items-center gap-1.5 ${BLOG_CAPS}`}
                      style={{ color: BLOG_PAPER.red }}
                    >
                      read article →
                    </p>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </BlogShell>
  );
}
