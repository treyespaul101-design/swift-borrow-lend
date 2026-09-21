import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/set-pin")({
  head: () => pageMeta("Redirecting", "Continue to the secure Best Duo Sinking Fund sign-in page."),
  component: SetPinPage,
});

function SetPinPage() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate({ to: "/auth", replace: true });
  }, [navigate]);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-8">
      <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm">
        Redirecting to sign in…
      </div>
    </div>
  );
}
