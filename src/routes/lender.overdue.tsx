import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportsBundle } from "@/lib/reports.functions";
import { peso, formatDate } from "@/lib/format";
import { AlertTriangle } from "lucide-react";
import { useMemo } from "react";
import { computeLoanState, isOverdue } from "@/lib/loan-math";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/overdue")({
  head: () => pageMeta("Overdue Loans", "Review overdue member and outsider loans requiring attention."),
  component: OverduePage,
});

function OverduePage() {
  const bundleFn = useServerFn(getReportsBundle);
  const { data, isLoading } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });

  const rows = useMemo(() => {
    if (!data) return [];
    const memberById = new Map<string, any>((data.members ?? []).map((m: any) => [m.id, m]));
    const outsiderById = new Map<string, any>((data.outsiders ?? []).map((o: any) => [o.id, o]));
    const paysByLoan = new Map<string, any[]>();
    for (const p of data.payments ?? []) {
      const arr = paysByLoan.get(p.loan_id) ?? [];
      arr.push(p); paysByLoan.set(p.loan_id, arr);
    }
    const opaysByLoan = new Map<string, any[]>();
    for (const p of data.outsiderPayments ?? []) {
      const arr = opaysByLoan.get(p.outsider_loan_id) ?? [];
      arr.push(p); opaysByLoan.set(p.outsider_loan_id, arr);
    }
    const today = new Date();
    const list: any[] = [];
    for (const l of data.loans ?? []) {
      if (!isOverdue(l, paysByLoan.get(l.id) ?? [], today)) continue;
      const st = computeLoanState(l, paysByLoan.get(l.id) ?? [], today);
      list.push({
        who: memberById.get(l.member_id)?.name ?? "—",
        type: "Member",
        loanDate: l.loan_date,
        principal: Number(l.principal),
        balance: st.remaining,
        interestDue: st.interestDue,
      });
    }
    for (const l of data.outsiderLoans ?? []) {
      if (!isOverdue(l, opaysByLoan.get(l.id) ?? [], today)) continue;
      const st = computeLoanState(l, opaysByLoan.get(l.id) ?? [], today);
      list.push({
        who: outsiderById.get(l.outsider_id)?.name ?? "—",
        type: "Outsider",
        loanDate: l.loan_date,
        principal: Number(l.principal),
        balance: st.remaining,
        interestDue: st.interestDue,
      });
    }
    return list.sort((a, b) => (a.loanDate < b.loanDate ? -1 : 1));
  }, [data]);

  const totalBalance = rows.reduce((s, r) => s + r.balance, 0);
  const totalInterest = rows.reduce((s, r) => s + r.interestDue, 0);

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reports</p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold"><AlertTriangle className="h-6 w-6 text-destructive" /> Overdue Loans</h1>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatMini label="Overdue Loans" value={rows.length.toString()} tone="negative" />
        <StatMini label="Overdue Balance" value={peso(totalBalance)} tone="negative" />
        <StatMini label="Interest Due" value={peso(totalInterest)} tone="negative" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Borrower</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Loan Date</th>
                <th className="px-4 py-3 text-right">Principal</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3 text-right">Interest Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>}
              {!isLoading && rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No overdue loans. </td></tr>}
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5 font-medium">{r.who}</td>
                  <td className="px-4 py-2.5"><span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wide">{r.type}</span></td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{formatDate(r.loanDate)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{peso(r.principal)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-destructive">{peso(r.balance)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-destructive">{peso(r.interestDue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatMini({ label, value, tone }: { label: string; value: string; tone?: "negative" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-card">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg font-semibold tabular-nums ${tone === "negative" ? "text-destructive" : ""}`}>{value}</div>
    </div>
  );
}
