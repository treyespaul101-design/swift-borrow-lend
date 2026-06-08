import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/set-pin")({
  head: () => ({ meta: [{ title: "Redirecting — Sinking Fund" }] }),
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
