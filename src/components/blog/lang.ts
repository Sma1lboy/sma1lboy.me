import { useSyncExternalStore } from "react";
import type { BlogLang } from "@/lib/blog";

const KEY = "blog-lang";
const listeners = new Set<() => void>();

/** 读者选过就用选的,没选过按浏览器语言:中文浏览器看中文版,其余看英文原文。 */
function read(): BlogLang {
  const saved = localStorage.getItem(KEY);
  if (saved === "zh" || saved === "en") return saved;
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function setBlogLang(lang: BlogLang) {
  localStorage.setItem(KEY, lang);
  listeners.forEach((notify) => notify());
}

export function useBlogLang(): BlogLang {
  return useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, read);
}
