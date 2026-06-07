import { createFileRoute } from "@tanstack/react-router";

// Index just shows a loading state; AppLayout redirects based on role.
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Sinking Fund" }] }),
  component: () => (
    <div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">Redirecting…</div>
  ),
});
