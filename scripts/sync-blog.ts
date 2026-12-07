import fs from "node:fs";
import path from "node:path";

interface Args {
  md: string;
  images?: string;
  slug: string;
  title: string;
  subtitle: string;
  date: string;
  tags: string[];
  cover?: string;
  xUrl?: string;
  draft: boolean;
}

function parseArgs(argv: string[]): Args {
  const map = new Map<string, string>();
  let draft = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--draft") {
      draft = true;
      continue;
    }
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const val = argv[i + 1];
      if (!val || val.startsWith("--")) {
        throw new Error(`Missing value for --${key}`);
      }
      map.set(key, val);
      i += 1;
    }
  }

  const md = map.get("md");
  const slug = map.get("slug");
  const title = map.get("title");
  if (!md || !slug || !title) {
    throw new Error(
      "Usage: bun run sync-blog -- --md <file.md> --slug <slug> --title <title> [--subtitle <text>] [--date YYYY-MM-DD] [--tags a,b] [--images <dir>] [--cover 00-cover.jpg] [--x-url <url>] [--draft]",
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const tagsRaw = map.get("tags") ?? "";
  const tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    md: path.resolve(md),
    images: map.get("images") ? path.resolve(map.get("images")!) : undefined,
    slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
    title: title.trim(),
    subtitle: (map.get("subtitle") ?? "").trim(),
    date: (map.get("date") ?? today).trim(),
    tags,
    cover: map.get("cover")?.trim(),
    xUrl: map.get("x-url")?.trim(),
    draft,
  };
}

function yamlQuote(value: string): string {
  return JSON.stringify(value);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const repoRoot = path.resolve(import.meta.dirname, "..");
  const contentDir = path.join(repoRoot, "src/content/blog");
  const publicImgDir = path.join(repoRoot, "public/images/blog", args.slug);
  const imgSearchDir = args.images ?? path.dirname(args.md);

  if (!fs.existsSync(args.md)) {
    throw new Error(`Markdown file not found: ${args.md}`);
  }

  fs.mkdirSync(contentDir, { recursive: true });
  fs.mkdirSync(publicImgDir, { recursive: true });

  const copied = new Set<string>();
  const copyAsset = (ref: string): string => {
    if (/^https?:\/\//.test(ref) || ref.startsWith("/")) {
      return ref;
    }
    const cleanRef = ref.replace(/^\.\//, "");
    const candidateInSearch = path.join(imgSearchDir, cleanRef);
    const candidateRelative = path.join(path.dirname(args.md), cleanRef);
    const sourcePath = fs.existsSync(candidateInSearch)
      ? candidateInSearch
      : candidateRelative;

    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Image asset not found: ${ref} (checked ${sourcePath})`);
    }
    const fileName = path.basename(sourcePath);
    fs.copyFileSync(sourcePath, path.join(publicImgDir, fileName));
    copied.add(fileName);
    return `/images/blog/${args.slug}/${fileName}`;
  };

  let coverPath: string | undefined;
  if (args.cover) {
    coverPath = copyAsset(args.cover);
  } else {
    for (const candidate of ["00-cover.jpg", "00-cover.png", "cover.jpg", "cover.png"]) {
      if (fs.existsSync(path.join(imgSearchDir, candidate))) {
        coverPath = copyAsset(candidate);
        break;
      }
    }
  }

  let body = fs.readFileSync(args.md, "utf-8").replace(/\r\n/g, "\n").trim();
  if (body.startsWith("---\n")) {
    const end = body.indexOf("\n---\n", 4);
    if (end !== -1) {
      body = body.slice(end + 5).trim();
    }
  }

  body = body.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt: string, rawSrc: string) => {
    const publicSrc = copyAsset(rawSrc.trim());
    return `![${alt.trim()}](${publicSrc})`;
  });

  const fmLines = [
    "---",
    `title: ${yamlQuote(args.title)}`,
    ...(args.subtitle ? [`subtitle: ${yamlQuote(args.subtitle)}`] : []),
    `date: ${yamlQuote(args.date)}`,
    `slug: ${yamlQuote(args.slug)}`,
    ...(coverPath ? [`cover: ${yamlQuote(coverPath)}`] : []),
    `tags: [${args.tags.map(yamlQuote).join(", ")}]`,
    ...(args.xUrl ? [`xUrl: ${yamlQuote(args.xUrl)}`] : []),
    `draft: ${args.draft ? "true" : "false"}`,
    "---",
  ];

  const outFile = path.join(contentDir, `${args.slug}.md`);
  fs.writeFileSync(outFile, `${fmLines.join("\n")}\n\n${body}\n`, "utf-8");

  console.log(`Synced blog post -> ${path.relative(repoRoot, outFile)}`);
  console.log(`Copied ${copied.size} image(s) -> public/images/blog/${args.slug}/`);
}

main();
