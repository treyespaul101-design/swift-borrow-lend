import { useOpenCard } from "@/lib/use-open-card";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPersonalLoans, addPersonalLoan } from "@/lib/personal-loans.functions";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { peso, formatDate, todayPH } from "@/lib/format";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/personal/")({
  head: () => pageMeta("Personal Loans", "View and manage interest-free personal loans."),
  component: PersonalLoansPage,
});

function PersonalLoansPage() {
  const openCard = useOpenCard();
  const fn = useServerFn(listPersonalLoans);
  const addFn = useServerFn(addPersonalLoan);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["personalLoans"], queryFn: () => fn() });
  const [open, setOpen] = useState(false);
  const today = todayPH();
  const [form, setForm] = useState({ borrower_name: "", relationship: "", principal: 0, loan_date: today, notes: "" });
  const add = useMutation({
    mutationFn: () => addFn({ data: {
      borrower_name: form.borrower_name, relationship: form.relationship || null,
      principal: Number(form.principal), loan_date: form.loan_date,
      status: "active", notes: form.notes || null,
    } as any }),
    onSuccess: () => {
      setForm({ borrower_name: "", relationship: "", principal: 0, loan_date: today, notes: "" });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["personalLoans"] });
      qc.invalidateQueries({ queryKey: ["adminOverview"] });
      toast.success("Personal loan added");
    },
    onError: (e: any) => toast.error(e?.message ?? "Add failed"),
  });

  const loans = (data ?? []) as any[];
  const totalPrincipal = loans.reduce((s, l) => s + Number(l.principal), 0);
  const totalBalance = loans.reduce((s, l) => s + l._balance, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Personal Loans</h1>
          <p className="mt-1 text-sm text-muted-foreground">Interest-free loans for the owner, family, or special borrowers.</p>
        </div>
        <Button size="sm" onClick={() => setOpen((v) => !v)}><Plus className="mr-1 h-4 w-4" /> {open ? "Close" : "Add personal loan"}</Button>
      </header>

      {open && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="grid gap-2 rounded-lg border border-border bg-card p-4 shadow-sm sm:grid-cols-3">
          <label className="block space-y-1 sm:col-span-2"><span className="text-xs font-medium text-muted-foreground">Borrower name</span><Input value={form.borrower_name} onChange={(e) => setForm({ ...form, borrower_name: e.target.value })} required /></label>
          <label className="block space-y-1"><span className="text-xs font-medium text-muted-foreground">Relationship</span><Input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} placeholder="e.g. sister, owner" /></label>
          <label className="block space-y-1"><span className="text-xs font-medium text-muted-foreground">Loan amount</span><Input type="number" step="0.01" min={0.01} value={form.principal || ""} onChange={(e) => setForm({ ...form, principal: Number(e.target.value) })} required /></label>
          <label className="block space-y-1"><span className="text-xs font-medium text-muted-foreground">Loan date</span><Input type="date" value={form.loan_date} onChange={(e) => setForm({ ...form, loan_date: e.target.value })} required /></label>
          <label className="block space-y-1 sm:col-span-3"><span className="text-xs font-medium text-muted-foreground">Notes</span><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="sm:col-span-3"><Button type="submit" disabled={add.isPending}>Save loan</Button></div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card label="Loans" value={String(loans.length)} />
        <Card label="Total Released" value={peso(totalPrincipal)} />
        <Card label="Total Balance" value={peso(totalBalance)} tone={totalBalance > 0 ? "negative" : undefined} />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No personal loans yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/50">
              <tr>{["Borrower", "Relationship", "Loan Date", "Principal", "Paid", "Balance", "Status", ""].map((h) => (
                <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {loans.map((l) => (
                <tr key={l.id} {...openCard("/lender/personal/$id", l.id)} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 font-medium">{l.borrower_name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{l.relationship ?? "—"}</td>
                  <td className="px-3 py-2">{formatDate(l.loan_date)}</td>
                  <td className="px-3 py-2 tabular-nums">{peso(Number(l.principal))}</td>
                  <td className="px-3 py-2 tabular-nums">{peso(l._paid)}</td>
                  <td className={cn("px-3 py-2 tabular-nums", l._balance > 0 && "text-destructive font-medium")}>{peso(l._balance)}</td>
                  <td className="px-3 py-2 capitalize text-muted-foreground">{String(l.status).replace("_", " ")}</td>
                  <td className="px-3 py-2 text-right"><Button asChild size="sm" variant="outline"><Link to="/lender/personal/$id" params={{ id: l.id }}>Open</Link></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Card({ label, value, tone }: { label: string; value: string; tone?: "negative" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-lg font-semibold tabular-nums", tone === "negative" && "text-destructive")}>{value}</div>
    </div>
  );
}
