import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ShieldCheck, User, Sun, Moon, KeyRound } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { lookupMemberAccess, lookupOutsiderAccess, loginAdmin } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { setAdminAccess, setMemberAccess, setOutsiderAccess } from "@/lib/use-auth";
import brandLogo from "@/assets/best-duo-sinking-fund-logo.svg";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/auth")({
  head: () => pageMeta("Sign in", "Sign in securely to your Best Duo Sinking Fund member or administrator account."),
  component: AuthPage,
});

type Tab = "member" | "borrower" | "admin";

function AuthPage() {
  const [tab, setTab] = useState<Tab>("member");
  const { mode, toggle } = useTheme();
  return (
    <div className="relative mx-auto flex max-w-md flex-col gap-6 py-8">
      <button
        onClick={toggle}
        aria-label="Toggle theme"
        className="fixed right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card/60 text-muted-foreground backdrop-blur hover:text-foreground"
      >
        {mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      <div className="text-center">
        <img src={brandLogo} alt="Best Duo Sinking Fund" className="mx-auto h-14 w-14 rounded-full shadow-glow" />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Best Duo Sinking Fund</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-card p-1">
        {(["member", "borrower", "admin"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded px-3 py-2 text-sm font-medium capitalize transition-colors",
              tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        {tab === "member" ? <MemberForm /> : tab === "borrower" ? <OutsiderForm /> : <AdminForm />}
      </div>
      <a href="/privacy" className="flex min-h-11 items-center justify-center text-sm text-muted-foreground underline">Privacy notice</a>
    </div>
  );
}

function OutsiderForm() {
  const fn = useServerFn(lookupOutsiderAccess);
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const mut = useMutation({
    mutationFn: (v: { code: string }) => fn({ data: v }),
    onSuccess: (res) => {
      if (!res.ok) { setStatus({ tone: "error", message: res.message }); return; }
      setOutsiderAccess(res.outsider);
      setStatus({ tone: "success", message: res.message });
      window.setTimeout(() => navigate({ to: "/borrower", replace: true }), 250);
    },
  });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); setStatus(null); mut.mutate({ code }); }}
      className="space-y-3"
    >
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Borrower Access Code (e.g. OBX7K2QP)"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="pl-8"
          autoComplete="username"
          maxLength={80}
        />
      </div>
      <Button type="submit" className="w-full" disabled={mut.isPending || code.trim().length < 4}>
        {mut.isPending ? "Checking access code…" : "View My Loans"}
      </Button>
      {mut.error && <p className="text-sm text-destructive">{(mut.error as Error).message}</p>}
      {status && (
        <p className={cn("text-sm", status.tone === "success" ? "text-success" : "text-destructive")}>{status.message}</p>
      )}
      <p className="text-center text-xs text-muted-foreground">For non-member borrowers. Ask the lender for your access code.</p>
    </form>
  );
}

function MemberForm() {
  const fn = useServerFn(lookupMemberAccess);
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const mut = useMutation({
    mutationFn: (v: { code: string }) => fn({ data: v }),
    onSuccess: async (res) => {
      if (!res.ok) {
        setStatus({ tone: "error", message: res.message });
        return;
      }

      setMemberAccess(res.member);
      setStatus({ tone: "success", message: res.message });
      window.setTimeout(() => {
        navigate({ to: "/borrower", replace: true });
      }, 250);
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setStatus(null);
        mut.mutate({ code });
      }}
      className="space-y-3"
    >
      <div className="relative">
        <User className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Private Member Access Code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="pl-8"
          autoComplete="username"
          maxLength={80}
        />
      </div>
      <Button type="submit" className="w-full" disabled={mut.isPending}>
        {mut.isPending ? "Checking member code…" : "Access My Account"}
      </Button>
      {mut.error && <p className="text-sm text-destructive">{(mut.error as Error).message}</p>}
      {status && (
        <p className={cn("text-sm", status.tone === "success" ? "text-success" : "text-destructive")}>
          {status.message}
        </p>
      )}
      <p className="text-center text-xs text-muted-foreground">Ask the lender for your private access code. Your visible member code no longer opens your account.</p>
    </form>
  );
}

function AdminForm() {
  const navigate = useNavigate();
  const fn = useServerFn(loginAdmin);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const mut = useMutation({
    mutationFn: () => fn({ data: { username, password } }),
    onSuccess: async (result) => {
      if (!result.ok) return;
      setAdminAccess();
      await navigate({ to: "/lender", replace: true });
    },
  });
  return <form onSubmit={e => { e.preventDefault(); mut.mutate(); }} className="space-y-3">
    <Input aria-label="Admin username" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" />
    <Input aria-label="Admin password" type="password" placeholder="Admin password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
    <Button type="submit" className="w-full" disabled={mut.isPending || !username || !password}>
      {mut.isPending ? "Checking credentials…" : "Enter Admin Dashboard"}
    </Button>
    {mut.data && !mut.data.ok && <p role="alert" className="text-sm text-destructive">{mut.data.message}</p>}
    {mut.error && <p role="alert" className="text-sm text-destructive">{mut.error.message}</p>}
    <p className="text-xs text-muted-foreground">Use your existing administrator password, not the former browser passcode.</p>
  </form>;
}

