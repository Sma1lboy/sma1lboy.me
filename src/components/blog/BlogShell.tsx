import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { MONO } from "../homes/ascii/data";
import { setBlogLang, useBlogLang } from "./lang";
import { BLOG_CAPS, BLOG_PALETTE, BLOG_PAPER } from "./tokens";

interface BlogShellProps {
  backTo: "/" | "/blog";
  backLabel: string;
  sectionLabel: string;
  rightMeta?: React.ReactNode;
  footerPath: string;
  children: React.ReactNode;
}

export function BlogShell({
  backTo,
  backLabel,
  sectionLabel,
  rightMeta,
  footerPath,
  children,
}: BlogShellProps) {
  const lang = useBlogLang();

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = BLOG_PALETTE.paper;
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  return (
    <div
      lang={lang === "zh" ? "zh-CN" : "en"}
      className="min-h-[100dvh] text-[13px] leading-[1.65] sm:text-[14px]"
      style={
        {
          "--paper": BLOG_PALETTE.paper,
          "--ink": BLOG_PALETTE.ink,
          "--dim": BLOG_PALETTE.dim,
          "--rule": BLOG_PALETTE.rule,
          "--red": BLOG_PALETTE.red,
          background: BLOG_PAPER.paper,
          color: BLOG_PAPER.ink,
          fontFamily: MONO,
          colorScheme: "dark",
        } as React.CSSProperties
      }
    >
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1280px] flex-col px-6 sm:px-10 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:-outline-offset-2 [&_a:focus-visible]:outline-[var(--red)] [&_a:focus-visible]:outline-solid">
        <header
          className={`flex flex-wrap items-center justify-between gap-4 border-b pt-8 pb-4 ${BLOG_CAPS}`}
          style={{ borderColor: BLOG_PAPER.rule, color: BLOG_PAPER.dim }}
        >
          <div className="flex items-center gap-[2ch]">
            <Link
              to={backTo}
              className="transition-colors hover:text-[var(--red)]"
              style={{ color: BLOG_PAPER.ink }}
            >
              ← {backLabel}
            </Link>
            <span className="hidden sm:inline" style={{ color: BLOG_PAPER.rule }}>
              /
            </span>
            <span className="hidden sm:inline">{sectionLabel}</span>
          </div>
          <div className="flex items-center gap-[2ch]">
            {rightMeta ?? <span>SMA1LBOY.ME</span>}
            <span className="flex items-center gap-[1ch]">
              {(["en", "zh"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setBlogLang(code)}
                  aria-pressed={lang === code}
                  className="cursor-pointer transition-colors hover:text-[var(--red)]"
                  style={{ color: lang === code ? BLOG_PAPER.ink : BLOG_PAPER.dim }}
                >
                  {code === "en" ? "EN" : "中文"}
                </button>
              ))}
            </span>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-20 border-t pt-6 pb-10" style={{ borderColor: BLOG_PAPER.rule }}>
          <div
            className={`flex flex-wrap items-center gap-x-[2ch] gap-y-2 ${BLOG_CAPS}`}
            style={{ color: BLOG_PAPER.dim }}
          >
            <span
              className="px-[1ch]"
              style={{ background: BLOG_PAPER.ink, color: BLOG_PAPER.paper }}
            >
              (END)
            </span>
            <span>{footerPath}</span>
            <Link to="/" className="transition-colors hover:text-[var(--ink)]">
              home
            </Link>
            <Link to="/blog" className="transition-colors hover:text-[var(--ink)]">
              blog
            </Link>
            <a
              href="https://github.com/Sma1lboy/sma1lboy.me"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto hover:underline"
              style={{ color: BLOG_PAPER.red }}
            >
              source ↗
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
