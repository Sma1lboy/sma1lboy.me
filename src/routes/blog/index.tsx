import { createFileRoute } from "@tanstack/react-router";
import BlogIndexPage from "@/components/blog/BlogIndexPage";

export const Route = createFileRoute("/blog/")({
  component: BlogIndexPage,
});
