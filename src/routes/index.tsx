import { createFileRoute } from "@tanstack/react-router";

// Index just shows a loading state; AppLayout redirects based on role.
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageMeta("Best Duo Sinking Fund", "Secure savings, contributions, and lending management for the Best Duo community."),
  component: () => (
    <div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">Redirecting…</div>
  ),
});
