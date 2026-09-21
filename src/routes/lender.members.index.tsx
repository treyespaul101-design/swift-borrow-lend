import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMembers, addMember } from "@/lib/members.functions";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, ChevronRight, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { peso } from "@/lib/format";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/members/")({
  head: () => pageMeta("Members", "View and manage Best Duo Sinking Fund members and account balances."),
  component: MembersPage,
});

function MembersPage() {
  const fn = useServerFn(listMembers);
  const { data, isLoading } = useQuery({ queryKey: ["members"], queryFn: () => fn() });
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const list = (data ?? []) as any[];
    if (!q.trim()) return list;
    const t = q.toLowerCase();
    return list.filter(
      (m) => m.name.toLowerCase().includes(t) || m.member_code.toLowerCase().includes(t),
    );
  }, [data, q]);

  async function copyCode(code: string) {
    try { await navigator.clipboard.writeText(code); toast.success("Member code copied"); }
    catch { toast.error("Copy failed"); }
  }

  return (
    <div className="space-y-5">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin</p>
          <h1 className="mt-1 truncate text-xl font-semibold tracking-tight sm:text-2xl">Members</h1>
        </div>
        <AddMemberDialog />
      </header>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search by name or code…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
      </div>

      {/* Mobile: card list */}
      <div className="space-y-2 sm:hidden">
        {isLoading && <p className="text-center text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && rows.length === 0 && <p className="text-center text-sm text-muted-foreground">No members found.</p>}
        {rows.map((m) => (
          <div key={m.id} className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-medium">{m.name}</div>
                <div className="mt-0.5 flex items-center gap-1">
                  <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">{m.member_code}</span>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => copyCode(m.member_code)} aria-label="Copy code">
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <Button asChild size="sm">
                <Link to="/lender/members/$id" params={{ id: m.id }}>Open <ChevronRight className="ml-0.5 h-4 w-4" /></Link>
              </Button>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-muted-foreground">Regular</dt><dd className="tabular-nums">{peso(Number(m.regular_amount))}</dd></div>
              <div><dt className="text-muted-foreground">Total Paid</dt><dd className="tabular-nums">{peso(Number(m._totalPaid ?? 0))}</dd></div>
              <div><dt className="text-muted-foreground">Loan Bal.</dt><dd className={cn("tabular-nums", Number(m._loanBalance) > 0 && "text-destructive font-medium")}>{peso(Number(m._loanBalance ?? 0))}</dd></div>
            </dl>
          </div>
        ))}
      </div>

      {/* Desktop: simplified table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-sm sm:block">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50">
            <tr>
              {["Name", "Code", "Regular", "Total Paid", "Loan Balance", ""].map((h) => (
                <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-muted-foreground">Loading…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-muted-foreground">No members found.</td></tr>
            )}
            {rows.map((m, i) => (
              <tr key={m.id} className={cn("border-b border-border last:border-0 hover:bg-muted/40", i % 2 && "bg-muted/20")}>
                <td className="px-3 py-2 font-medium">{m.name}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs">{m.member_code}</span>
                    <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => copyCode(m.member_code)} aria-label="Copy code">
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </td>
                <td className="px-3 py-2 tabular-nums">{peso(Number(m.regular_amount))}</td>
                <td className="px-3 py-2 tabular-nums">{peso(Number(m._totalPaid ?? 0))}</td>
                <td className={cn("px-3 py-2 tabular-nums", Number(m._loanBalance) > 0 && "text-destructive font-medium")}>{peso(Number(m._loanBalance ?? 0))}</td>
                <td className="px-3 py-2 text-right">
                  <Link to="/lender/members/$id" params={{ id: m.id }} className="inline-flex items-center text-sm text-accent hover:underline">
                    Open <ChevronRight className="h-4 w-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AddMemberDialog() {
  const fn = useServerFn(addMember);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    member_code: "",
    contact: "",
    regular_amount: 0,
    starting_balance: 0,
    status: "active" as const,
    notes: "",
  });
  const mut = useMutation({
    mutationFn: (v: any) => fn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["members"] });
      qc.invalidateQueries({ queryKey: ["adminOverview"] });
      setOpen(false);
      setForm({ name: "", member_code: "", contact: "", regular_amount: 0, starting_balance: 0, status: "active", notes: "" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="shrink-0"><Plus className="mr-1 h-4 w-4" /> Add Member</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add New Member</DialogTitle></DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mut.mutate({
              name: form.name,
              member_code: form.member_code || undefined,
              contact: form.contact || null,
              regular_amount: Number(form.regular_amount) || 0,
              starting_balance: Number(form.starting_balance) || 0,
              status: form.status,
              notes: form.notes || null,
            });
          }}
          className="space-y-3"
        >
          <Field label="Member Name *">
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Member Code (leave blank to auto-generate)">
            <Input value={form.member_code} onChange={(e) => setForm({ ...form, member_code: e.target.value.toUpperCase() })} placeholder="ELM4821" />
          </Field>
          <Field label="Contact info">
            <Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Regular contribution">
              <Input type="number" min={0} step="0.01" value={form.regular_amount} onChange={(e) => setForm({ ...form, regular_amount: Number(e.target.value) })} />
            </Field>
            <Field label="Starting balance">
              <Input type="number" step="0.01" value={form.starting_balance} onChange={(e) => setForm({ ...form, starting_balance: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Notes">
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <p className="text-xs text-muted-foreground">Temporary PIN will be <span className="font-mono">0000</span>. Member must change it on first login.</p>
          {mut.error && <p className="text-sm text-destructive">{(mut.error as Error).message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={mut.isPending}>{mut.isPending ? "Saving…" : "Add Member"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
