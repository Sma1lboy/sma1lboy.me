import React from "react";
import { MONO } from "../homes/ascii/data";

const TOKEN_RE =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|(?<![A-Za-z0-9])_[^_\s][^_]*_(?![A-Za-z0-9])|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)<>]+)/g;

function trimUrlTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = "";
  while (/[.,;:!?]$/.test(url)) {
    trailing = url.slice(-1) + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}

export function InlineMarkdown({ text }: { text: string }) {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      nodes.push(text.slice(lastIndex, idx));
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded px-1.5 py-0.5 text-[0.87em]"
          style={{
            fontFamily: MONO,
            background: "#1b1a18",
            color: "#f3dcc0",
            border: "1px solid #2e2b26",
          }}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-[#f5f1e8]">
          <InlineMarkdown text={token.slice(2, -2)} />
        </strong>,
      );
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
      nodes.push(
        <em key={key++} className="text-[#eae6dc] italic">
          <InlineMarkdown text={token.slice(1, -1)} />
        </em>,
      );
    } else if (token.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (m) {
        const [, label, href] = m;
        const external = /^https?:\/\//.test(href);
        nodes.push(
          <a
            key={key++}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="underline decoration-[#ff7a45]/60 underline-offset-[3px] transition-colors hover:text-[#ff7a45] hover:decoration-[#ff7a45]"
            style={{ color: "#f3efe6" }}
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      const { url, trailing } = trimUrlTrailingPunctuation(token);
      const display = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
      nodes.push(
        <React.Fragment key={key++}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#ff7a45]/60 underline-offset-[3px] transition-colors hover:text-[#ff7a45] hover:decoration-[#ff7a45]"
            style={{ color: "#f3efe6" }}
          >
            {display}
          </a>
          {trailing}
        </React.Fragment>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes}</>;
}
