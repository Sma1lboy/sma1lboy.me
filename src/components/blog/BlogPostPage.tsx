import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, X } from "lucide-react";
import {
  formatBlogDate,
  getPostBySlug,
  getPublishedPosts,
  type BlogBlock,
  type BlogTocItem,
} from "@/lib/blog";
import { MONO } from "../homes/ascii/data";
import { BlogShell } from "./BlogShell";
import { InlineMarkdown } from "./InlineMarkdown";
import { useBlogLang } from "./lang";
import { PostStats } from "./PostStats";
import { BLOG_CAPS, BLOG_HOVER_BG, BLOG_PAPER, BLOG_PROSE_FONT } from "./tokens";

function useActiveHeading(toc: BlogTocItem[]) {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id ?? "");

  useEffect(() => {
    if (toc.length === 0) return;
    const onScroll = () => {
      let current = toc[0].id;
      for (const item of toc) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.32) {
          current = item.id;
        }
      }
      setActiveId(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [toc]);

  return activeId;
}

function useReadProgress() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setPct(100);
        return;
      }
      setPct(Math.max(0, Math.min(100, Math.round((window.scrollY / total) * 100))));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return pct;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="my-7 overflow-hidden border"
      style={{ borderColor: BLOG_PAPER.rule, background: "#161614" }}
    >
      <div
        className={`flex items-center justify-between border-b px-4 py-2 ${BLOG_CAPS}`}
        style={{
          borderColor: "#2d2a25",
          color: BLOG_PAPER.dim,
          fontFamily: MONO,
        }}
      >
        <span>{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-[var(--ink)]"
        >
          {copied ? (
            <>
              <Check size={12} style={{ color: BLOG_PAPER.red }} />
              <span style={{ color: BLOG_PAPER.red }}>copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className="overflow-x-auto p-4 text-[13px] leading-[1.65]"
        style={{ fontFamily: MONO, color: "#eae6dc" }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function BlockRenderer({
  block,
  onZoom,
}: {
  block: BlogBlock;
  onZoom: (src: string, caption: string) => void;
}) {
  switch (block.type) {
    case "heading": {
      if (block.level === 2) {
        return (
          <h2
            id={block.id}
            className="mt-14 mb-5 scroll-mt-10 border-t pt-7 text-[1.45rem] leading-[1.25] font-bold tracking-[-0.025em] sm:text-[1.65rem]"
            style={{
              borderColor: "#2c2924",
              color: "#f4f0e7",
              fontFamily: BLOG_PROSE_FONT,
            }}
          >
            <InlineMarkdown text={block.text} />
          </h2>
        );
      }
      if (block.level === 3) {
        return (
          <h3
            id={block.id}
            className="mt-10 mb-4 scroll-mt-10 text-[1.22rem] leading-[1.3] font-bold tracking-[-0.02em] sm:text-[1.35rem]"
            style={{ color: "#f4f0e7", fontFamily: BLOG_PROSE_FONT }}
          >
            <InlineMarkdown text={block.text} />
          </h3>
        );
      }
      return (
        <h4
          id={block.id}
          className="mt-8 mb-3 scroll-mt-10 text-[1.05rem] font-semibold"
          style={{ color: "#f4f0e7", fontFamily: BLOG_PROSE_FONT }}
        >
          <InlineMarkdown text={block.text} />
        </h4>
      );
    }

    case "paragraph":
      return (
        <p className="my-5 text-[16.5px] leading-[1.78] text-[#dcd8ce] sm:text-[17px]">
          <InlineMarkdown text={block.text} />
        </p>
      );

    case "figure":
      return (
        <figure className="my-9">
          <button
            type="button"
            onClick={() => onZoom(block.src, block.caption)}
            className="group block w-full cursor-zoom-in overflow-hidden border text-left transition-colors hover:border-[var(--red)]"
            style={{ borderColor: BLOG_PAPER.rule, background: "#181715" }}
          >
            <img
              src={block.src}
              alt={block.caption || "Article diagram"}
              loading="lazy"
              className="no-dark-filter block w-full object-contain"
            />
          </button>
          {block.caption && (
            <figcaption
              className="mt-2.5 text-[12px] leading-[1.55]"
              style={{ color: BLOG_PAPER.dim, fontFamily: MONO }}
            >
              {block.caption}
            </figcaption>
          )}
        </figure>
      );

    case "code":
      return <CodeBlock lang={block.lang} code={block.code} />;

    case "blockquote":
      return (
        <blockquote
          className="my-7 border-l-2 py-3 pr-4 pl-5 text-[16px] leading-[1.72] text-[#e8e4da]"
          style={{
            borderColor: BLOG_PAPER.red,
            background: "#171614",
          }}
        >
          {block.lines.map((line, i) => (
            <p key={i} className={i > 0 ? "mt-2" : undefined}>
              <InlineMarkdown text={line} />
            </p>
          ))}
        </blockquote>
      );

    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag
          className={`my-5 space-y-3 pl-6 text-[16.5px] leading-[1.75] text-[#dcd8ce] sm:text-[17px] ${
            block.ordered ? "list-decimal" : "list-disc"
          } marker:text-[#ff7a45]`}
        >
          {block.items.map((item, i) => (
            <li key={i} className="pl-1">
              <InlineMarkdown text={item} />
            </li>
          ))}
        </Tag>
      );
    }

    case "hr":
      return (
        <hr
          className="my-10 border-0 border-t border-dashed"
          style={{ borderColor: BLOG_PAPER.rule }}
        />
      );
  }
}

export default function BlogPostPage({ slug }: { slug: string }) {
  const lang = useBlogLang();
  const post = useMemo(() => getPostBySlug(slug, lang), [slug, lang]);
  const published = useMemo(() => getPublishedPosts(lang), [lang]);
  const activeId = useActiveHeading(post?.toc ?? []);
  const readPct = useReadProgress();
  const [zoomed, setZoomed] = useState<{ src: string; caption: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const { prevPost, nextPost } = useMemo(() => {
    const idx = published.findIndex((p) => p.slug === slug);
    if (idx === -1) return { prevPost: undefined, nextPost: undefined };
    return {
      prevPost: published[idx + 1],
      nextPost: published[idx - 1],
    };
  }, [published, slug]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  useEffect(() => {
    if (!post) return;
    const prev = document.title;
    document.title = `${post.title} — sma1lboy.me`;
    return () => {
      document.title = prev;
    };
  }, [post]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      setLinkCopied(false);
    }
  };

  if (!post) {
    return (
      <BlogShell
        backTo="/blog"
        backLabel="all posts"
        sectionLabel="BLOG(1) · NOT FOUND"
        footerPath={`sma1lboy.me/blog/${slug}`}
      >
        <div className="py-24">
          <p className={BLOG_CAPS} style={{ color: BLOG_PAPER.red }}>
            404 · ENTRY NOT FOUND
          </p>
          <h1 className="mt-3 text-2xl font-bold">No article found at /blog/{slug}</h1>
          <Link
            to="/blog"
            className={`mt-6 inline-block underline ${BLOG_CAPS}`}
            style={{ color: BLOG_PAPER.red }}
          >
            ← return to blog index
          </Link>
        </div>
      </BlogShell>
    );
  }

  return (
    <BlogShell
      backTo="/blog"
      backLabel="all posts"
      sectionLabel={`BLOG(1) · ${formatBlogDate(post.date)}`}
      rightMeta={
        <div className="flex items-center gap-[2ch]">
          <span>{post.readingMinutes} min read</span>
          {post.xUrl && (
            <a
              href={post.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
              style={{ color: BLOG_PAPER.red }}
            >
              x article ↗
            </a>
          )}
        </div>
      }
      footerPath={`sma1lboy.me/blog/${post.slug}`}
    >
      <article className="pt-10 sm:pt-14">
        <header className="max-w-[880px]">
          <div
            className={`flex flex-wrap items-center gap-x-[1.5ch] gap-y-1 ${BLOG_CAPS}`}
            style={{ color: BLOG_PAPER.dim }}
          >
            <time dateTime={post.date} className="tabular-nums">
              {formatBlogDate(post.date)}
            </time>
            <span>·</span>
            <span>{post.wordCount} words</span>
            <span>·</span>
            <span>{post.readingMinutes} min read</span>
            {post.draft && (
              <>
                <span>·</span>
                <span style={{ color: BLOG_PAPER.red }}>draft</span>
              </>
            )}
          </div>

          <h1
            className="mt-4 text-[clamp(1.9rem,4vw,3rem)] leading-[1.12] font-bold tracking-[-0.03em]"
            style={{ color: "#f6f2e9", fontFamily: BLOG_PROSE_FONT }}
          >
            {post.title}
          </h1>

          {post.subtitle && (
            <p
              className="mt-4 max-w-[66ch] text-[17px] leading-[1.58] sm:text-[19px]"
              style={{ color: BLOG_PAPER.dim, fontFamily: BLOG_PROSE_FONT }}
            >
              {post.subtitle}
            </p>
          )}

          {post.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className={`border px-2 py-0.5 ${BLOG_CAPS}`}
                  style={{ borderColor: BLOG_PAPER.rule, color: BLOG_PAPER.dim }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {post.cover && (
          <figure className="mt-9">
            <button
              type="button"
              onClick={() => setZoomed({ src: post.cover!, caption: post.title })}
              className="block w-full cursor-zoom-in overflow-hidden border transition-colors hover:border-[var(--red)]"
              style={{ borderColor: BLOG_PAPER.rule, background: "#181715" }}
            >
              <img
                src={post.cover}
                alt={post.title}
                className="no-dark-filter block max-h-[560px] w-full bg-white object-contain"
              />
            </button>
          </figure>
        )}

        <div
          className="mt-12 grid gap-10 border-t pt-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14"
          style={{ borderColor: BLOG_PAPER.rule }}
        >
          <aside className="hidden self-start lg:sticky lg:top-10 lg:block">
            <div className="flex items-center justify-between">
              <span className={BLOG_CAPS} style={{ color: BLOG_PAPER.dim }}>
                CONTENTS
              </span>
              <span className={`tabular-nums ${BLOG_CAPS}`} style={{ color: BLOG_PAPER.red }}>
                {readPct}%
              </span>
            </div>

            {post.toc.length > 0 && (
              <nav aria-label="Table of contents" className="mt-4 space-y-2">
                {post.toc.map((item) => {
                  const active = activeId === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`block text-[12px] leading-[1.45] transition-colors hover:text-[var(--ink)] ${
                        item.level === 3 ? "pl-3" : ""
                      }`}
                      style={{
                        color: active ? BLOG_PAPER.ink : BLOG_PAPER.dim,
                      }}
                    >
                      <span
                        className="mr-1.5 inline-block w-[1.2ch]"
                        style={{
                          color: active ? BLOG_PAPER.red : "transparent",
                        }}
                      >
                        →
                      </span>
                      {item.text}
                    </a>
                  );
                })}
              </nav>
            )}

            <div className="mt-8 border-t pt-5" style={{ borderColor: "#2d2a25" }}>
              <button
                type="button"
                onClick={handleCopyLink}
                className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-[var(--ink)] ${BLOG_CAPS}`}
                style={{ color: linkCopied ? BLOG_PAPER.red : BLOG_PAPER.dim }}
              >
                {linkCopied ? <Check size={12} /> : <Copy size={12} />}
                <span>{linkCopied ? "link copied" : "copy link"}</span>
              </button>
            </div>
          </aside>

          <div className="min-w-0" style={{ fontFamily: BLOG_PROSE_FONT }}>
            {post.blocks.map((block, idx) => (
              <BlockRenderer
                key={idx}
                block={block}
                onZoom={(src, caption) => setZoomed({ src, caption })}
              />
            ))}
            <PostStats slug={post.slug} />
          </div>
        </div>

        {(prevPost || nextPost) && (
          <nav
            aria-label="Adjacent posts"
            className="mt-16 grid gap-px border-t pt-8 sm:grid-cols-2"
            style={{ borderColor: BLOG_PAPER.rule }}
          >
            {prevPost ? (
              <Link
                to="/blog/$slug"
                params={{ slug: prevPost.slug }}
                className={`group border p-5 transition-colors ${BLOG_HOVER_BG}`}
                style={{ borderColor: BLOG_PAPER.rule }}
              >
                <span className={BLOG_CAPS} style={{ color: BLOG_PAPER.dim }}>
                  ← older
                </span>
                <p
                  className="mt-2 text-[15px] font-bold transition-colors group-hover:text-[var(--red)]"
                  style={{ fontFamily: BLOG_PROSE_FONT }}
                >
                  {prevPost.title}
                </p>
              </Link>
            ) : (
              <div />
            )}

            {nextPost ? (
              <Link
                to="/blog/$slug"
                params={{ slug: nextPost.slug }}
                className={`group border p-5 text-right transition-colors ${BLOG_HOVER_BG}`}
                style={{ borderColor: BLOG_PAPER.rule }}
              >
                <span className={BLOG_CAPS} style={{ color: BLOG_PAPER.dim }}>
                  newer →
                </span>
                <p
                  className="mt-2 text-[15px] font-bold transition-colors group-hover:text-[var(--red)]"
                  style={{ fontFamily: BLOG_PROSE_FONT }}
                >
                  {nextPost.title}
                </p>
              </Link>
            ) : (
              <div />
            )}
          </nav>
        )}
      </article>

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomed(null)}
          className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center bg-black/90 p-6 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setZoomed(null)}
            aria-label="Close image preview"
            className="absolute top-5 right-5 cursor-pointer border p-2 text-[#e8e4da] transition-colors hover:border-[#ff7a45] hover:text-[#ff7a45]"
            style={{ borderColor: BLOG_PAPER.rule, background: "#101010" }}
          >
            <X size={16} />
          </button>
          <img
            src={zoomed.src}
            alt={zoomed.caption}
            onClick={(e) => e.stopPropagation()}
            className="no-dark-filter max-h-[84vh] max-w-[92vw] cursor-default border object-contain"
            style={{ borderColor: BLOG_PAPER.rule }}
          />
          {zoomed.caption && (
            <p
              className="mt-3 max-w-[80ch] text-center text-[12px]"
              style={{ color: BLOG_PAPER.dim, fontFamily: MONO }}
            >
              {zoomed.caption}
            </p>
          )}
        </div>
      )}
    </BlogShell>
  );
}
