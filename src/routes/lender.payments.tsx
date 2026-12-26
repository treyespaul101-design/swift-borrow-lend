import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportsBundle } from "@/lib/reports.functions";
import { peso, formatDate } from "@/lib/format";
import { Receipt } from "lucide-react";
import { useMemo, useState } from "react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/payments")({
  head: () => pageMeta("Payments", "Review member and outsider loan payment history."),
  component: PaymentsPage,
});

function PaymentsPage() {
  const bundleFn = useServerFn(getReportsBundle);
  const { data, isLoading } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    if (!data) return [];
    const memberById = new Map<string, any>((data.members ?? []).map((m: any) => [m.id, m]));
    const outsiderById = new Map<string, any>((data.outsiders ?? []).map((o: any) => [o.id, o]));
    const merged: any[] = [];
    for (const p of data.payments ?? []) {
      merged.push({
        date: p.date, type: "Member Loan",
        to: p.loans?.member_id ? "/lender/members/$id" : null, id: p.loans?.member_id,
        who: memberById.get(p.loans?.member_id)?.name ?? "—",
        principal: Number(p.principal_paid || 0),
        interest: Number(p.interest_paid || 0),
        notes: p.notes ?? "",
      });
    }
    for (const p of data.outsiderPayments ?? []) {
      merged.push({
        date: p.date, type: "Outsider Loan",
        to: p.outsider_loans?.outsider_id ? "/lender/outsiders/$id" : null, id: p.outsider_loans?.outsider_id,
        who: outsiderById.get(p.outsider_loans?.outsider_id)?.name ?? "—",
        principal: Number(p.principal_paid || 0),
        interest: Number(p.interest_paid || 0),
        notes: p.notes ?? "",
      });
    }
    merged.sort((a, b) => (a.date < b.date ? 1 : -1));
    const term = q.trim().toLowerCase();
    return term ? merged.filter((r) => r.who.toLowerCase().includes(term) || r.type.toLowerCase().includes(term)) : merged;
  }, [data, q]);

  const totals = rows.reduce(
    (acc, r) => ({ principal: acc.principal + r.principal, interest: acc.interest + r.interest }),
    { principal: 0, interest: 0 },
  );

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reports</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold"><Receipt className="h-6 w-6 text-primary" /> Payments Ledger</h1>
        </div>
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by name or type…"
          className="h-10 w-full max-w-xs rounded-xl border border-border bg-muted/40 px-3 text-sm outline-none focus:border-primary/50"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatMini label="Payments" value={rows.length.toString()} />
        <StatMini label="Principal Collected" value={peso(totals.principal)} />
        <StatMini label="Interest Collected" value={peso(totals.interest)} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Borrower</th>
                <th className="px-4 py-3 text-right">Principal</th>
                <th className="px-4 py-3 text-right">Interest</th>
                <th className="px-4 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>}
              {!isLoading && rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No payments.</td></tr>}
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{formatDate(r.date)}</td>
                  <td className="px-4 py-2.5"><span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wide">{r.type}</span></td>
                  <td className="px-4 py-2.5 font-medium">{r.to ? <Link to={r.to} params={{ id: r.id } as never} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{r.who} · Record payment</Link> : r.who}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{peso(r.principal)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-success">{peso(r.interest)}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-card">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}
