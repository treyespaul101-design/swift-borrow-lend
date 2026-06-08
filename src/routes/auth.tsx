import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Landmark, ShieldCheck, KeyRound, User } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loginMember, loginAdmin } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Sinking Fund" },
      { name: "description", content: "Sign in to access your account." },
    ],
  }),
  component: AuthPage,
});

type Tab = "member" | "admin";

function AuthPage() {
  const [tab, setTab] = useState<Tab>("member");
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-8">
      <div className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-primary text-primary-foreground">
          <Landmark className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sinking Fund</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-md border border-border bg-card p-1">
        {(["member", "admin"] as Tab[]).map((t) => (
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
        {tab === "member" ? <MemberForm /> : <AdminForm />}
      </div>
    </div>
  );
}

function MemberForm() {
  const fn = useServerFn(loginMember);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const mut = useMutation({
    mutationFn: (v: { code: string; pin: string }) => fn({ data: v }),
    onSuccess: async (res) => {
      qc.setQueryData(["currentUser"], res.user);
      await qc.invalidateQueries({ queryKey: ["currentUser"] });
      navigate({ to: res.requirePinSetup ? "/set-pin" : "/borrower", replace: true });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mut.mutate({ code, pin });
      }}
      className="space-y-3"
    >
      <div className="relative">
        <User className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Member Code (e.g. ELM4821)"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="pl-8"
          autoComplete="username"
          maxLength={20}
        />
      </div>
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="password"
          placeholder="4-digit PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="pl-8 tracking-widest"
          inputMode="numeric"
          maxLength={4}
          autoComplete="current-password"
        />
      </div>
      <Button type="submit" className="w-full" disabled={mut.isPending}>
        {mut.isPending ? "Signing in…" : "Access My Account"}
      </Button>
      {mut.error && <p className="text-sm text-destructive">{(mut.error as Error).message}</p>}
      <p className="text-center text-xs text-muted-foreground">
        First time? Use PIN <span className="font-medium">0000</span> to set up your account.
      </p>
    </form>
  );
}

function AdminForm() {
  const fn = useServerFn(loginAdmin);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const mut = useMutation({
    mutationFn: (v: { username: string; password: string }) => fn({ data: v }),
    onSuccess: async (res) => {
      qc.setQueryData(["currentUser"], res.user);
      await qc.invalidateQueries({ queryKey: ["currentUser"] });
      navigate({ to: "/lender", replace: true });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mut.mutate({ username, password });
      }}
      className="space-y-3"
    >
      <div className="relative">
        <User className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Admin Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="pl-8"
          autoComplete="username"
        />
      </div>
      <div className="relative">
        <ShieldCheck className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="password"
          placeholder="Admin Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="pl-8"
          autoComplete="current-password"
        />
      </div>
      <Button type="submit" className="w-full" disabled={mut.isPending}>
        {mut.isPending ? "Signing in…" : "Sign in as Admin"}
      </Button>
      {mut.error && <p className="text-sm text-destructive">{(mut.error as Error).message}</p>}
    </form>
  );
}
