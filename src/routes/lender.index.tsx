import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminOverview } from "@/lib/members.functions";
import { importSeedData } from "@/lib/seed.functions";
import { listPersonalLoans } from "@/lib/personal-loans.functions";
import { getReportsBundle } from "@/lib/reports.functions";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";
import {
  Wallet, HandCoins, TrendingUp, AlertCircle, Users, Database,
  UserPlus2, Heart, Activity, ArrowUpRight, ArrowDownRight, Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

export const Route = createFileRoute("/lender/")({
  head: () => ({ meta: [{ title: "Admin Dashboard — Sinking Fund" }] }),
  component: AdminOverview,
});

const PIE_COLORS = [
  "oklch(0.62 0.22 295)",
  "oklch(0.65 0.20 260)",
  "oklch(0.70 0.18 220)",
  "oklch(0.72 0.18 155)",
  "oklch(0.78 0.16 75)",
];

function AdminOverview() {
  const fn = useServerFn(getAdminOverview);
  const seedFn = useServerFn(importSeedData);
  const personalFn = useServerFn(listPersonalLoans);
  const bundleFn = useServerFn(getReportsBundle);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["adminOverview"], queryFn: () => fn() });
  const { data: personalLoans = [] } = useQuery<any[]>({ queryKey: ["personalLoans"], queryFn: () => personalFn() as any });
  const { data: bundle } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });

  const seedMut = useMutation({
    mutationFn: () => seedFn({}),
    onSuccess: () => qc.invalidateQueries(),
  });

  const memberById = useMemo(() => {
    const map = new Map<string, any>();
    (bundle?.members ?? []).forEach((m: any) => map.set(m.id, m));
    (data?.members ?? []).forEach((m: any) => map.set(m.id, m));
    return map;
  }, [bundle, data]);

  const outsiderById = useMemo(() => {
    const map = new Map<string, any>();
    (bundle?.outsiders ?? []).forEach((o: any) => map.set(o.id, o));
    return map;
  }, [bundle]);

  const activity = useMemo(() => {
    if (!bundle) return [] as any[];
    const rows: any[] = [];
    for (const c of bundle.contributions ?? []) {
      rows.push({
        ts: c.date, kind: "Contribution",
        who: memberById.get(c.member_id)?.name ?? "Member",
        detail: c.notes ?? "Monthly contribution",
        amount: Number(c.amount), tone: "positive",
      });
    }
    for (const p of bundle.payments ?? []) {
      const name = memberById.get(p.loans?.member_id)?.name ?? "Member";
      const total = Number(p.principal_paid || 0) + Number(p.interest_paid || 0);
      rows.push({
        ts: p.date, kind: "Loan Payment", who: name,
        detail: `Principal ${peso(Number(p.principal_paid || 0))} · Interest ${peso(Number(p.interest_paid || 0))}`,
        amount: total, tone: "positive",
      });
    }
    for (const p of bundle.outsiderPayments ?? []) {
      const outsiderId = p.outsider_loans?.outsider_id;
      const name = outsiderById.get(outsiderId)?.name ?? "Outsider";
      const total = Number(p.principal_paid || 0) + Number(p.interest_paid || 0);
      rows.push({
        ts: p.date, kind: "Outsider Payment", who: name,
        detail: `Principal ${peso(Number(p.principal_paid || 0))} · Interest ${peso(Number(p.interest_paid || 0))}`,
        amount: total, tone: "positive",
      });
    }
    for (const l of bundle.loans ?? []) {
      if (l.status === "overdue") {
        rows.push({
          ts: l.loan_date, kind: "Overdue Loan",
          who: memberById.get(l.member_id)?.name ?? "Member",
          detail: "Loan marked overdue", amount: Number(l.principal), tone: "negative",
        });
      }
    }
    rows.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    return rows.slice(0, 5);
  }, [bundle, memberById, outsiderById]);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (error || !data) return <div className="text-sm text-destructive">{(error as Error)?.message || "Failed"}</div>;

  const t = data.totals;
  const ot = (data as any).outsiderTotals ?? { borrowers: 0, balance: 0, interestDue: 0, interestCollected: 0 };
  const reminders = ((data as any).interestReminders ?? []) as any[];
  const personalBalance = (personalLoans as any[]).reduce((s, l) => s + Number(l._balance || 0), 0);

  const pieData = [
    { name: "Available Fund", value: Math.max(0, t.availableFund - personalBalance) },
    { name: "Member Loan Balance", value: Math.max(0, t.outstanding) },
    { name: "Outsider Loan Balance", value: Math.max(0, ot.balance) },
    { name: "Personal Loan Balance", value: Math.max(0, personalBalance) },
    { name: "Interest Collected", value: Math.max(0, t.interestPaid + ot.interestCollected) },
  ];

  const empty = (data.members as any[]).length === 0;
  const today = new Date().toISOString().slice(0, 10);
  const alerts = reminders.filter((r) => r.interestDue > 0 && r.nextInterestDate <= today).slice(0, 5);

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Fund Overview</h1>
        </div>
        {empty && (
          <Button size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            <Database className="mr-1 h-4 w-4" /> {seedMut.isPending ? "Importing…" : "Import seed data"}
          </Button>
        )}
      </header>

      {seedMut.error && <p className="text-sm text-destructive">{(seedMut.error as Error).message}</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Fund Collected" value={peso(t.totalCollected)} icon={Wallet} tone="positive" />
        <StatCard label="Available Balance" value={peso(t.availableFund - personalBalance)} icon={Wallet} tone={(t.availableFund - personalBalance) < 0 ? "negative" : "positive"} />
        <StatCard label="Outstanding Loans" value={peso(t.outstanding + ot.balance + personalBalance)} icon={HandCoins} tone={(t.outstanding + ot.balance + personalBalance) > 0 ? "negative" : undefined} />
        <StatCard label="Interest Collected" value={peso(t.interestPaid + ot.interestCollected)} icon={TrendingUp} tone="positive" />
        <StatCard label="Active Members" value={t.activeMembers} icon={Users} />
        <StatCard label="Active Borrowers" value={t.borrowers + ot.borrowers} icon={UserPlus2} />
        <StatCard label="Personal Loans" value={peso(personalBalance)} icon={Heart} tone={personalBalance > 0 ? "negative" : undefined} />
        <StatCard label="Pending Contributions" value={peso(t.totalPending)} icon={AlertCircle} tone={t.totalPending > 0 ? "negative" : undefined} />
      </div>

      {alerts.length > 0 && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 shadow-card">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-destructive">
            <Bell className="h-4 w-4" /> Important alerts ({alerts.length})
          </div>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {alerts.map((r, i) => (
              <li key={i} className="flex items-center justify-between rounded-lg bg-background/40 px-3 py-2 text-xs">
                <span className="truncate font-medium">{r.name}</span>
                <span className="ml-2 shrink-0 tabular-nums text-destructive">Due {peso(r.interestDue)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-1 animate-fade-in">
          <h2 className="mb-3 text-sm font-semibold">Fund Breakdown</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <defs>
                  {PIE_COLORS.map((c, i) => (
                    <radialGradient key={i} id={`pieGlow-${i}`} cx="50%" cy="50%" r="65%">
                      <stop offset="0%" stopColor={c} stopOpacity={1} />
                      <stop offset="100%" stopColor={c} stopOpacity={0.55} />
                    </radialGradient>
                  ))}
                  <filter id="pieGlowFilter" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={92} paddingAngle={3} stroke="hsl(var(--background))" strokeWidth={2} filter="url(#pieGlowFilter)">
                  {pieData.map((_, i) => <Cell key={i} fill={`url(#pieGlow-${i})`} />)}
                </Pie>
                <Tooltip
                  formatter={(v: any) => peso(Number(v))}
                  contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-2 animate-fade-in">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Activity className="h-4 w-4 text-primary" /> Recent Activity
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Last 5</span>
          </div>
          {activity.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <>
              <ol className="relative space-y-3 border-l border-border pl-4">
                {activity.map((r, i) => (
                  <li key={i} className="relative animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                    <span className={cn(
                      "absolute -left-[21px] top-1.5 grid h-3 w-3 place-items-center rounded-full ring-4 ring-background",
                      r.tone === "positive" ? "bg-success" : r.tone === "negative" ? "bg-destructive" : "bg-primary",
                    )} />
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-medium">{r.who}</span>
                          <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                            {r.kind}
                          </span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{r.detail}</div>
                        <div className="text-[11px] text-muted-foreground">{formatDate(r.ts)}</div>
                      </div>
                      <div className={cn(
                        "flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums",
                        r.tone === "positive" ? "text-success" : r.tone === "negative" ? "text-destructive" : "text-foreground",
                      )}>
                        {r.tone === "positive" ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                        {peso(r.amount)}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <Link
                to="/lender/activity"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-muted/40 py-2.5 text-xs font-medium text-muted-foreground transition-all hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
              >
                Scroll for more <ArrowDownRight className="h-3.5 w-3.5 rotate-45" />
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
