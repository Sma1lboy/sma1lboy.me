/**
 * 把 src/content/blog/*.md 翻成简体中文,写到 src/content/blog/zh/<slug>.md。
 *   bun run translate-blog            只翻还没有中文版的
 *   bun run translate-blog -- --force 全部重翻
 * 需要 OPENROUTER_API_KEY(环境变量或 ~/.env)。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 2026-11-22 的 arena.ai 文本榜:Gemini 4 Argon (High) 1520 分排第 2,在分数/成本的最优线上
const MODEL = "google/gemini-4-argon";

const PROMPT = `Translate this English technical blog post (Markdown with YAML frontmatter) into Simplified Chinese.

Write it the way a Chinese engineer would write the post themselves, not a line-by-line translation: restructure sentences where English order reads stiff, use the words Chinese developers actually say, and keep the author's blunt tone.

Rules:
- Output only the translated Markdown file, starting with the --- frontmatter line. No code fence around it, no commentary.
- In the frontmatter translate only the values of "title" and "subtitle". Copy every other line exactly.
- Keep the Markdown structure block for block: same headings, lists, paragraphs, images and code blocks, in the same order.
- Never change code blocks, inline code, URLs, image paths, env var names, commands or file paths. Translate image alt text.
- Keep product and protocol names in English (Rove, Claude Code, Codex, ACP, E2B, Agent Host, worktree, sandbox may stay as "sandbox" or "沙箱", pick one and stay consistent).
- Put a space between Chinese and adjacent English words or numbers. Use Chinese punctuation in Chinese sentences.`;

function apiKey(): string {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  const envFile = path.join(os.homedir(), ".env");
  const line = fs.existsSync(envFile)
    ? fs.readFileSync(envFile, "utf-8").match(/^(?:export\s+)?OPENROUTER_API_KEY=(.+)$/m)
    : null;
  if (!line) throw new Error("OPENROUTER_API_KEY not set (env or ~/.env)");
  return line[1].trim().replace(/^["']|["']$/g, "");
}

/** 翻译不许动的东西:frontmatter 里除标题副标题外的行、图片路径、代码块。 */
function assertStructure(source: string, translated: string, slug: string) {
  const fixedLines = (md: string) =>
    (md.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "")
      .split("\n")
      .filter((l) => !/^(title|subtitle):/.test(l))
      .join("\n");
  const images = (md: string) => [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  const code = (md: string) => md.match(/```[\s\S]*?```/g) ?? [];
  const headings = (md: string) => (md.match(/^#{2,4}\s/gm) ?? []).join("");

  const checks: [string, unknown, unknown][] = [
    ["frontmatter", fixedLines(source), fixedLines(translated)],
    ["image paths", images(source), images(translated)],
    ["code blocks", code(source), code(translated)],
    ["heading levels", headings(source), headings(translated)],
  ];
  for (const [name, a, b] of checks) {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      throw new Error(`${slug}: translation changed ${name}`);
    }
  }
}

async function translate(source: string): Promise<{ text: string; cost: number }> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      reasoning: { effort: "high" },
      usage: { include: true },
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: source },
      ],
    }),
  });
  const json = (await res.json()) as {
    choices?: { message: { content: string } }[];
    usage?: { cost?: number };
    error?: { message: string };
  };
  const text = json.choices?.[0]?.message.content;
  if (!res.ok || !text) throw new Error(`openrouter ${res.status}: ${json.error?.message}`);
  return {
    text: `${text
      .trim()
      .replace(/^```(?:markdown|md)?\n|\n```$/g, "")
      .trim()}\n`,
    cost: json.usage?.cost ?? 0,
  };
}

const contentDir = path.resolve(import.meta.dirname, "../src/content/blog");
const zhDir = path.join(contentDir, "zh");
const force = process.argv.includes("--force");
fs.mkdirSync(zhDir, { recursive: true });

for (const file of fs.readdirSync(contentDir).filter((f) => f.endsWith(".md"))) {
  const out = path.join(zhDir, file);
  if (fs.existsSync(out) && !force) {
    console.log(`skip ${file} (already translated)`);
    continue;
  }
  const source = fs.readFileSync(path.join(contentDir, file), "utf-8").replace(/\r\n/g, "\n");
  const { text, cost } = await translate(source);
  assertStructure(source, text, file);
  fs.writeFileSync(out, text, "utf-8");
  console.log(`wrote zh/${file}  $${cost.toFixed(4)}`);
}
