import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Landmark, ShieldCheck } from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Sinking Fund" },
      { name: "description", content: "Sign in to access your dashboard." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, isAdmin, loading, loginAdmin } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (isAdmin) navigate({ to: "/lender", replace: true });
    else if (user) navigate({ to: "/borrower", replace: true });
  }, [loading, user, isAdmin, navigate]);

  const onGoogle = async () => {
    setError(null);
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/borrower",
    });
    if (result.error) {
      setError(result.error.message || "Sign-in failed");
      setBusy(false);
    }
  };

  const onAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginAdmin(password)) navigate({ to: "/lender", replace: true });
    else setError("Incorrect admin password");
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-8">
      <div className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-primary text-primary-foreground">
          <Landmark className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Members sign in with Google. Admin uses a password.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <Button onClick={onGoogle} disabled={busy} className="w-full" variant="outline">
          <GoogleIcon /> Continue with Google
        </Button>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          ADMIN ACCESS
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={onAdmin} className="space-y-3">
          <div className="relative">
            <ShieldCheck className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="password"
              placeholder="Admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-8"
              autoComplete="current-password"
            />
          </div>
          <Button type="submit" className="w-full">
            Sign in as Admin
          </Button>
        </form>

        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.4-1.7 4-5.5 4-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}
