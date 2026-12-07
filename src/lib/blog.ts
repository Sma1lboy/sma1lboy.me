export interface BlogTocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export type BlogBlock =
  | { type: "heading"; level: 2 | 3 | 4; id: string; text: string }
  | { type: "paragraph"; text: string }
  | { type: "figure"; src: string; caption: string }
  | { type: "code"; lang: string; code: string }
  | { type: "blockquote"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "hr" };

export interface BlogPost {
  slug: string;
  title: string;
  subtitle: string;
  date: string;
  cover?: string;
  tags: string[];
  xUrl?: string;
  draft: boolean;
  wordCount: number;
  readingMinutes: number;
  toc: BlogTocItem[];
  blocks: BlogBlock[];
}

interface Frontmatter {
  title?: string;
  subtitle?: string;
  date?: string;
  slug?: string;
  cover?: string;
  tags?: string[];
  xUrl?: string;
  draft?: boolean;
}

const rawModules = import.meta.glob("../content/blog/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw: string): { meta: Frontmatter; body: string } {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: {}, body: normalized };
  }
  const end = normalized.indexOf("\n---\n", 4);
  if (end === -1) {
    return { meta: {}, body: normalized };
  }

  const header = normalized.slice(4, end);
  const body = normalized.slice(end + 5).trim();
  const meta: Frontmatter = {};

  for (const line of header.split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const rawVal = line.slice(idx + 1).trim();
    if (!rawVal) continue;

    if (key === "tags") {
      if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
        meta.tags = rawVal
          .slice(1, -1)
          .split(",")
          .map((t) => stripQuotes(t))
          .filter(Boolean);
      } else {
        meta.tags = rawVal
          .split(",")
          .map((t) => stripQuotes(t))
          .filter(Boolean);
      }
    } else if (key === "draft") {
      meta.draft = rawVal === "true";
    } else if (key === "title") {
      meta.title = stripQuotes(rawVal);
    } else if (key === "subtitle") {
      meta.subtitle = stripQuotes(rawVal);
    } else if (key === "date") {
      meta.date = stripQuotes(rawVal);
    } else if (key === "slug") {
      meta.slug = stripQuotes(rawVal);
    } else if (key === "cover") {
      meta.cover = stripQuotes(rawVal);
    } else if (key === "xUrl") {
      meta.xUrl = stripQuotes(rawVal);
    }
  }

  return { meta, body };
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseMarkdown(body: string): { blocks: BlogBlock[]; toc: BlogTocItem[] } {
  const lines = body.split("\n");
  const blocks: BlogBlock[] = [];
  const toc: BlogTocItem[] = [];
  const seenIds = new Map<string, number>();

  const nextHeadingId = (text: string): string => {
    const base = slugifyHeading(text) || "section";
    const count = seenIds.get(base) ?? 0;
    seenIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const headingMatch = /^(#{2,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const id = nextHeadingId(text);
      blocks.push({ type: "heading", level, id, text });
      if (level === 2 || level === 3) {
        toc.push({ id, text, level });
      }
      i += 1;
      continue;
    }

    const figureMatch = /^!\[(.*)\]\(([^)]+)\)$/.exec(trimmed);
    if (figureMatch) {
      blocks.push({
        type: "figure",
        caption: figureMatch[1].trim(),
        src: figureMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith("```") ||
        next.startsWith(">") ||
        /^#{2,4}\s+/.test(next) ||
        /^!\[.*\]\([^)]+\)$/.test(next) ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^[-*_]{3,}$/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return { blocks, toc };
}

function estimateWords(body: string): number {
  const withoutCode = body.replace(/```[\s\S]*?```/g, " ");
  const withoutImages = withoutCode.replace(/!\[[^\]]*\]\([^)]+\)/g, " ");
  const latinWords = (withoutImages.match(/[A-Za-z0-9_'-]+/g) ?? []).length;
  const cjkChars = (withoutImages.match(/[\u4e00-\u9fff]/g) ?? []).length;
  return latinWords + Math.round(cjkChars / 1.5);
}

const ALL_POSTS: BlogPost[] = Object.entries(rawModules)
  .map(([filePath, raw]) => {
    const fileSlug = filePath.split("/").pop()?.replace(/\.md$/i, "") ?? "post";
    const { meta, body } = parseFrontmatter(raw);
    const { blocks, toc } = parseMarkdown(body);
    const wordCount = estimateWords(body);
    const readingMinutes = Math.max(1, Math.round(wordCount / 220));

    return {
      slug: meta.slug ?? fileSlug,
      title: meta.title ?? fileSlug,
      subtitle: meta.subtitle ?? "",
      date: meta.date ?? "2026-01-01",
      cover: meta.cover,
      tags: meta.tags ?? [],
      xUrl: meta.xUrl,
      draft: meta.draft ?? false,
      wordCount,
      readingMinutes,
      toc,
      blocks,
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

export function getPublishedPosts(): BlogPost[] {
  return ALL_POSTS.filter((p) => !p.draft);
}

export function getAllPosts(): BlogPost[] {
  return ALL_POSTS;
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return ALL_POSTS.find((p) => p.slug === slug);
}

export function formatBlogDate(iso: string): string {
  return iso.replace(/-/g, ".");
}
