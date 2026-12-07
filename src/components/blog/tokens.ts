export const BLOG_PAPER = {
  paper: "var(--paper)",
  ink: "var(--ink)",
  dim: "var(--dim)",
  rule: "var(--rule)",
  red: "var(--red)",
} as const;

export const BLOG_PALETTE = {
  paper: "#101010",
  ink: "#e8e4da",
  dim: "#8a867c",
  rule: "#4a463f",
  red: "#ff7a45",
} as const;

export const BLOG_CAPS = "text-[11px] leading-[1.4] tracking-[0.08em] uppercase";

export const BLOG_HOVER_BG = "hover:bg-[color-mix(in_srgb,var(--rule)_22%,var(--paper))]";

export const BLOG_ROW_RULE =
  "after:absolute after:inset-x-3 after:bottom-0 after:border-b after:border-dashed after:border-[var(--rule)]";

export const BLOG_PROSE_FONT =
  'ui-sans-serif, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';
