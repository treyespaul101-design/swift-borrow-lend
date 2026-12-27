import { isOverdue } from "@/lib/loan-math";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportsBundle } from "@/lib/reports.functions";
import { getAdminOverview } from "@/lib/members.functions";
import { peso } from "@/lib/format";
import { BarChart3, FileSpreadsheet, TrendingUp, Wallet, HandCoins, AlertTriangle, Calendar } from "lucide-react";
import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { computeLoanState } from "@/lib/loan-math";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/reports")({
  head: () => pageMeta("Reports & Analytics", "Analyze Best Duo Sinking Fund collections, lending, and balances."),
  component: ReportsPage,
});

function ReportsPage() {
  const bundleFn = useServerFn(getReportsBundle);
  const overviewFn = useServerFn(getAdminOverview);
  const { data: bundle } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });
  const { data: overview } = useQuery<any>({ queryKey: ["adminOverview"], queryFn: () => overviewFn() });

  const monthly = useMemo(() => {
    if (!bundle) return [];
    const bucket: Record<string, { month: string; contributions: number; interest: number; principal: number }> = {};
    const key = (d: string) => d.slice(0, 7);
    for (const c of bundle.contributions ?? []) {
      const k = key(c.date);
      bucket[k] ??= { month: k, contributions: 0, interest: 0, principal: 0 };
      bucket[k].contributions += Number(c.amount || 0);
    }
    for (const p of bundle.payments ?? []) {
      const k = key(p.date);
      bucket[k] ??= { month: k, contributions: 0, interest: 0, principal: 0 };
      bucket[k].principal += Number(p.principal_paid || 0);
      bucket[k].interest += Number(p.interest_paid || 0);
    }
    for (const p of bundle.outsiderPayments ?? []) {
      const k = key(p.date);
      bucket[k] ??= { month: k, contributions: 0, interest: 0, principal: 0 };
      bucket[k].principal += Number(p.principal_paid || 0);
      bucket[k].interest += Number(p.interest_paid || 0);
    }
    return Object.values(bucket).sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  }, [bundle]);

  const totals = overview?.totals ?? { totalCollected: 0, outstanding: 0, interestPaid: 0 };
  const ot = overview?.outsiderTotals ?? { balance: 0, interestCollected: 0 };
  const overdue =
    (bundle?.loans ?? []).filter((l: any) => isOverdue(l, (bundle?.payments ?? []).filter((x: any) => x.loan_id === l.id))).length +
    (bundle?.outsiderLoans ?? []).filter((l: any) => isOverdue(l, (bundle?.outsiderPayments ?? []).filter((x: any) => x.outsider_loan_id === l.id))).length;

  const overpaymentCredit = useMemo(() => {
    if (!bundle) return 0;
    const paysByLoan = new Map<string, any[]>();
    for (const p of bundle.payments ?? []) {
      const arr = paysByLoan.get(p.loan_id) ?? []; arr.push(p); paysByLoan.set(p.loan_id, arr);
    }
    const opaysByLoan = new Map<string, any[]>();
    for (const p of bundle.outsiderPayments ?? []) {
      const arr = opaysByLoan.get(p.outsider_loan_id) ?? []; arr.push(p); opaysByLoan.set(p.outsider_loan_id, arr);
    }
    const today = new Date();
    let total = 0;
    for (const l of bundle.loans ?? []) total += computeLoanState(l, paysByLoan.get(l.id) ?? [], today).creditBalance;
    for (const l of bundle.outsiderLoans ?? []) total += computeLoanState(l, opaysByLoan.get(l.id) ?? [], today).creditBalance;
    return total;
  }, [bundle]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Insights</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold"><BarChart3 className="h-6 w-6 text-primary" /> Reports & Analytics</h1>
        </div>
        <Link to="/lender/backup" className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm hover:bg-muted">
          <FileSpreadsheet className="h-4 w-4" /> Export Excel Backup
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi icon={Wallet} label="Fund Collected" value={peso(totals.totalCollected)} />
        <Kpi icon={HandCoins} label="Outstanding" value={peso(totals.outstanding + ot.balance)} />
        <Kpi icon={TrendingUp} label="Interest Collected" value={peso(totals.interestPaid + ot.interestCollected)} />
        <Kpi icon={AlertTriangle} label="Overdue Loans" value={overdue.toString()} tone={overdue > 0 ? "negative" : undefined} />
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Calendar className="h-4 w-4 text-primary" /> Monthly Summary (last 12 months)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }}
                formatter={(v: any) => peso(Number(v))}
              />
              <Bar dataKey="contributions" name="Contributions" fill="var(--brand-gold-light)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="principal" name="Principal Paid" fill="var(--brand-gold-deep)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="interest" name="Interest Paid" fill="oklch(0.72 0.18 155)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ReportCard title="Outstanding Loans" href="/lender/loans" value={peso(totals.outstanding + ot.balance)} description="Total unpaid principal across members and outsiders." />
        <ReportCard title="Overdue Borrowers" href="/lender/overdue" value={overdue.toString()} description="Loans currently marked overdue." />
        <ReportCard title="Interest Collected" href="/lender/payments" value={peso(totals.interestPaid + ot.interestCollected)} description="All interest revenue from member and outsider loans." />
        <ReportCard title="Contribution Summary" href="/lender/contributions" value={peso(totals.totalCollected)} description="Total member contributions to the fund." />
        <ReportCard title="Principal Overpayment Credit" href="/lender/payments" value={peso(overpaymentCredit)} description="Principal paid beyond balances — owed back to borrowers, settled manually." />
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone?: "negative" }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" /> {label}</div>
      <div className={`mt-2 text-lg font-semibold tabular-nums sm:text-xl ${tone === "negative" ? "text-destructive" : ""}`}>{value}</div>
    </div>
  );
}

function ReportCard({ title, href, value, description }: { title: string; href: string; value: string; description: string }) {
  return (
    <Link to={href} className="group rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:border-primary/40 hover:shadow-glow">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs text-primary opacity-0 transition-opacity group-hover:opacity-100">View →</span>
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </Link>
  );
}
