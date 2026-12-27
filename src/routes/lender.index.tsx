import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminOverview } from "@/lib/members.functions";
import { PendingCard } from "@/components/PendingCard";
import { CloseYearCard } from "@/components/CloseYearCard";
import { importSeedData } from "@/lib/seed.functions";
import { listPersonalLoans } from "@/lib/personal-loans.functions";
import { getReportsBundle } from "@/lib/reports.functions";
import { peso, formatDate } from "@/lib/format";
import {
  TrendingUp, Landmark, Database,
  UserPlus2, ArrowUp, ArrowDown, Receipt, ChevronDown, Banknote, PiggyBank, LineChart as LineChartIcon, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PieChart, Pie, Cell, Sector, ResponsiveContainer, Tooltip,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import brandLogo from "@/assets/best-duo-sinking-fund-logo.svg";
import { computeLoanState, isOverdue } from "@/lib/loan-math";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/")({
  head: () => pageMeta("Admin Dashboard", "Monitor Best Duo Sinking Fund balances, lending activity, collections, and fund growth."),
  component: AdminOverview,
});

const PIE_COLORS = [
  "var(--chart-available)",
  "var(--chart-members)",
  "var(--chart-outsiders)",
  "var(--chart-personal)",
  "var(--chart-interest)",
];

function AdminOverview() {
  const fn = useServerFn(getAdminOverview);
  const seedFn = useServerFn(importSeedData);
  const personalFn = useServerFn(listPersonalLoans);
  const bundleFn = useServerFn(getReportsBundle);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["adminOverview"], queryFn: () => fn() });
  const { data: personalLoans = [], isLoading: personalLoading } = useQuery<any[]>({ queryKey: ["personalLoans"], queryFn: () => personalFn() as any });
  const { data: bundle, isLoading: bundleLoading } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });
  const [growthMode, setGrowthMode] = useState<"yearly" | "monthly">("monthly");
  const [activeSlice, setActiveSlice] = useState<number | undefined>();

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
        ts: c.date, kind: "Monthly Contribution",
        who: memberById.get(c.member_id)?.name ?? "Member",
        amount: Number(c.amount), direction: "in", icon: "contrib",
        badge: "SUCCESS", badgeTone: "success",
      });
    }
    for (const p of bundle.payments ?? []) {
      const name = memberById.get(p.loans?.member_id)?.name ?? "Member";
      const total = Number(p.principal_paid || 0) + Number(p.interest_paid || 0);
      const interestOnly = Number(p.principal_paid || 0) === 0 && Number(p.interest_paid || 0) > 0;
      rows.push({
        ts: p.date, kind: interestOnly ? "Interest Paid" : "Loan Repayment", who: name,
        amount: total, direction: "in", icon: "up",
        badge: "VERIFIED", badgeTone: "primary",
      });
    }
    for (const p of bundle.outsiderPayments ?? []) {
      const outsiderId = p.outsider_loans?.outsider_id;
      const name = outsiderById.get(outsiderId)?.name ?? "Outsider";
      const total = Number(p.principal_paid || 0) + Number(p.interest_paid || 0);
      rows.push({
        ts: p.date, kind: "Outsider Payment", who: name,
        amount: total, direction: "in", icon: "up",
        badge: "VERIFIED", badgeTone: "primary",
      });
    }
    for (const l of bundle.outsiderLoans ?? []) {
      rows.push({
        ts: l.loan_date, kind: "New Outsider Loan",
        who: outsiderById.get(l.outsider_id)?.name ?? "Outsider",
        amount: Number(l.principal), direction: "out", icon: "down",
        badge: l.status === "paid" ? "PAID" : "RELEASED",
        badgeTone: l.status === "paid" ? "success" : "warning",
      });
    }
    for (const l of bundle.loans ?? []) {
      rows.push({
        ts: l.loan_date, kind: "New Member Loan",
        who: memberById.get(l.member_id)?.name ?? "Member",
        amount: Number(l.principal), direction: "out", icon: "down",
        badge: l.status === "paid" ? "PAID" : "RELEASED",
        badgeTone: l.status === "paid" ? "success" : "warning",
      });
    }
    rows.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    return rows.slice(0, 100);
  }, [bundle, memberById, outsiderById]);

  const growth = useMemo(() => {
    const map = new Map<string, number>();
    const iso = (d: string) => growthMode === "monthly" ? d.slice(0, 7) : d.slice(0, 4);
    for (const c of bundle?.contributions ?? []) {
      const k = iso(c.date);
      map.set(k, (map.get(k) ?? 0) + Number(c.amount));
    }
    for (const p of bundle?.payments ?? []) {
      const k = iso(p.date);
      map.set(k, (map.get(k) ?? 0) + Number(p.principal_paid || 0) + Number(p.interest_paid || 0));
    }
    const points = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    let running = 0;
    return points.map(([label, val]) => {
      running += val;
      return { label, value: running };
    });
  }, [bundle, growthMode]);

  const overdueSummary = useMemo(() => {
    if (!bundle) return { count: 0, amountAtRisk: 0 };
    const memberPayments = new Map<string, any[]>();
    for (const payment of bundle.payments ?? []) {
      const rows = memberPayments.get(payment.loan_id) ?? [];
      rows.push(payment);
      memberPayments.set(payment.loan_id, rows);
    }
    const outsiderPayments = new Map<string, any[]>();
    for (const payment of bundle.outsiderPayments ?? []) {
      const rows = outsiderPayments.get(payment.outsider_loan_id) ?? [];
      rows.push(payment);
      outsiderPayments.set(payment.outsider_loan_id, rows);
    }
    const today = new Date();
    let count = 0;
    let amountAtRisk = 0;
    for (const loan of bundle.loans ?? []) {
      if (!isOverdue(loan, memberPayments.get(loan.id) ?? [], today)) continue;
      const state = computeLoanState(loan, memberPayments.get(loan.id) ?? [], today);
      count += 1;
      amountAtRisk += state.remaining + state.interestDue;
    }
    for (const loan of bundle.outsiderLoans ?? []) {
      if (!isOverdue(loan, outsiderPayments.get(loan.id) ?? [], today)) continue;
      const state = computeLoanState(loan, outsiderPayments.get(loan.id) ?? [], today);
      count += 1;
      amountAtRisk += state.remaining + state.interestDue;
    }
    return { count, amountAtRisk };
  }, [bundle]);

  if (isLoading || personalLoading || bundleLoading) return <DashboardSkeleton />;

  if (error || !data) return <div className="text-sm text-destructive">{(error as Error)?.message || "Failed"}</div>;

  const t = data.totals;
  const ot = (data as any).outsiderTotals ?? { borrowers: 0, balance: 0, interestDue: 0, interestCollected: 0 };
  const personalBalance = (personalLoans as any[]).reduce((s, l) => s + Number(l._balance || 0), 0);

  const availableBal = t.availableFund - personalBalance;
  const outstanding = t.outstanding + ot.balance + personalBalance;
  const interestTotal = t.interestPaid + ot.interestCollected;
  const totalCollected = Math.max(1, t.totalCollected);
  const trendPct = ((interestTotal / totalCollected) * 100).toFixed(1);

  const pctAvail = Math.max(0, Math.min(100, (availableBal / totalCollected) * 100));
  const pctOut = Math.max(0, Math.min(100, (outstanding / totalCollected) * 100));
  const pctInt = Math.max(0, Math.min(100, (interestTotal / totalCollected) * 100));

  const pieData = [
    { name: "Available", value: Math.max(0, availableBal) },
    { name: "Members",  value: Math.max(0, t.outstanding) },
    { name: "Outsiders", value: Math.max(0, ot.balance) },
    { name: "Personal", value: Math.max(0, personalBalance) },
    { name: "Interest", value: Math.max(0, interestTotal) },
  ];
  const pieSum = pieData.reduce((s, d) => s + d.value, 0);

  const members = (data.members as any[]);
  const empty = members.length === 0;
  const memberAvatars = members.slice(0, 3);
  const extraMembers = Math.max(0, t.activeMembers - memberAvatars.length);

  return (
    <div className="space-y-5 animate-fade-in">
      {empty && (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card/60 p-4">
          <p className="text-sm text-muted-foreground">No data yet — start by importing seed data.</p>
          <Button size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            <Database className="mr-1 h-4 w-4" /> {seedMut.isPending ? "Importing…" : "Import seed data"}
          </Button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* ============ LEFT COLUMN ============ */}
        <div className="space-y-5">
          {/* Hero card */}
          <div className="relative overflow-hidden rounded-lg border border-border bg-card p-5 shadow-card sm:p-8">
            <div className="relative flex items-start justify-between gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-success">
                  Total Fund Collected
                </p>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
                    {peso(t.totalCollected)}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success">
                    <TrendingUp className="h-3.5 w-3.5" /> +{trendPct}%
                  </span>
                </div>
                <p className="mt-3 max-w-lg text-sm text-muted-foreground">
                  Aggregate total of all active savings goals and community contributions for the current fiscal cycle.
                </p>
              </div>
              <div className="hidden shrink-0 sm:block">
                <div className="grid h-24 w-24 place-items-center rounded-2xl border border-border bg-background/40 backdrop-blur">
                  <Banknote className="h-12 w-12 text-success" strokeWidth={1.4} />
                </div>
              </div>
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MiniStat
              label="Available Balance"
              value={peso(availableBal)}
              icon={Landmark}
              pct={pctAvail}
              barClass="bg-success"
            />
            <MiniStat
              label="Outstanding Loans"
              value={peso(outstanding)}
              icon={Receipt}
              pct={pctOut}
              barClass="bg-primary"
            />
            <MiniStat
              label="Interest Collected"
              value={peso(interestTotal)}
              icon={TrendingUp}
              pct={pctInt}
              barClass="bg-gradient-primary"
            />
            <MiniStat
              label="Overdue Loans"
              value={String(overdueSummary.count)}
              hint={`${peso(overdueSummary.amountAtRisk)} at risk`}
              icon={AlertTriangle}
              pct={overdueSummary.count > 0 ? 100 : 0}
              barClass="bg-destructive"
              tone="destructive"
            />
          </div>

          {/* Members + Borrowers + Fund Breakdown */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-4 md:col-span-1">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Members
                  </p>
                  <div className="flex -space-x-2">
                    {memberAvatars.map((m: any, i: number) => (
                      <div
                        key={i}
                        className="grid h-7 w-7 place-items-center rounded-full border-2 border-card bg-gradient-primary text-[10px] font-bold text-primary-foreground"
                        title={m.name}
                      >
                        {(m.name?.[0] ?? "?").toUpperCase()}
                      </div>
                    ))}
                    {extraMembers > 0 && (
                      <div className="grid h-7 w-7 place-items-center rounded-full border-2 border-card bg-muted text-[10px] font-bold">
                        +{extraMembers}
                      </div>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums">{t.activeMembers}</p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Borrowers
                  </p>
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
                    <UserPlus2 className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums">{t.borrowers + ot.borrowers}</p>
              </div>
            </div>

            {/* Fund Breakdown */}
            <div className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-card sm:p-5 md:col-span-2">
              <h2 className="text-base font-bold">Fund Breakdown</h2>
              {pieSum === 0 ? (
                <ChartEmpty label="No fund data yet" />
              ) : (
              <div className="mt-3 grid items-center gap-4 sm:grid-cols-[minmax(0,180px)_1fr]">
                <div className="relative mx-auto aspect-square w-full max-w-48 sm:max-w-none">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        {PIE_COLORS.map((c, i) => (
                          <g key={i}>
                            <radialGradient id={`pieGlow-${i}`} cx="42%" cy="32%" r="72%">
                              <stop offset="0%" stopColor={c} stopOpacity={1} />
                              <stop offset="100%" stopColor={c} stopOpacity={0.5} />
                            </radialGradient>
                            <radialGradient id={`pieBase-${i}`} cx="50%" cy="30%" r="78%">
                              <stop offset="0%" stopColor={c} stopOpacity={0.42} />
                              <stop offset="100%" stopColor={c} stopOpacity={0.16} />
                            </radialGradient>
                          </g>
                        ))}
                        <filter id="pieGlowFilter" x="-30%" y="-30%" width="160%" height="160%">
                          <feGaussianBlur stdDeviation="3" result="blur" />
                          <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                        <filter id="pieActiveFilter" x="-40%" y="-40%" width="180%" height="180%">
                          <feGaussianBlur stdDeviation="5" result="activeBlur" />
                          <feMerge>
                            <feMergeNode in="activeBlur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                      </defs>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="67%"
                        outerRadius="98%"
                        paddingAngle={3}
                        cy="53%"
                        stroke="none"
                        fill="var(--muted)"
                        isAnimationActive={false}
                        legendType="none"
                        tooltipType="none"
                        pointerEvents="none"
                      >
                        {pieData.map((_, i) => (
                          <Cell key={`base-${i}`} fill={`url(#pieBase-${i})`} />
                        ))}
                      </Pie>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="68%"
                        outerRadius="95%"
                        paddingAngle={3}
                        stroke="var(--card)"
                        strokeWidth={2}
                        filter="url(#pieGlowFilter)"
                        activeIndex={activeSlice}
                        activeShape={(props: any) => (
                          <Sector
                            {...props}
                            outerRadius={Number(props.outerRadius) + 6}
                            fill={props.fill}
                            stroke="var(--card)"
                            strokeWidth={2}
                            filter="url(#pieActiveFilter)"
                          />
                        )}
                        onMouseEnter={(_, index) => setActiveSlice(index)}
                        onMouseLeave={() => setActiveSlice(undefined)}
                        onClick={(_, index) => setActiveSlice((current) => current === index ? undefined : index)}
                        isAnimationActive
                        animationBegin={80}
                        animationDuration={900}
                        animationEasing="ease-out"
                      >
                        {pieData.map((_, i) => (
                          <Cell
                            key={i}
                            fill={`url(#pieGlow-${i})`}
                            tabIndex={0}
                            aria-label={`${pieData[i].name}: ${peso(pieData[i].value)}`}
                            onFocus={() => setActiveSlice(i)}
                            onBlur={() => setActiveSlice(undefined)}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: any) => peso(Number(v))}
                        contentStyle={{
                          background: "var(--popover)",
                          border: "1px solid var(--border)",
                          color: "var(--popover-foreground)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <div className="text-center">
                      <div className="text-lg font-bold tabular-nums">
                        {compact(t.totalCollected)}
                      </div>
                    </div>
                  </div>
                </div>
                <ul className="space-y-2 text-sm">
                  {pieData.map((d, i) => {
                          const pct = ((d.value / pieSum) * 100).toFixed(0);
                    return (
                      <li key={d.name} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ background: PIE_COLORS[i] }}
                          />
                          <span className="truncate text-muted-foreground">{d.name}</span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">{pct}%</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              )}
            </div>
          </div>

          {/* Fund Growth Projection */}
          <div className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-card sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <LineChartIcon className="h-4 w-4 text-primary" /> Fund Growth Projection
              </h2>
              <div className="inline-flex rounded-full border border-border bg-muted/40 p-0.5 text-[11px] font-semibold">
                <button
                  onClick={() => setGrowthMode("yearly")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    growthMode === "yearly" ? "bg-primary text-primary-foreground shadow-glow" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Yearly
                </button>
                <button
                  onClick={() => setGrowthMode("monthly")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    growthMode === "monthly" ? "bg-primary text-primary-foreground shadow-glow" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Monthly
                </button>
              </div>
            </div>
            <div className="mt-4 h-64">
              {growth.length === 0 ? (
                <ChartEmpty label="No growth data yet" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growth} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-gold-light)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--brand-gold-deep)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis width={46} stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => compact(v)} />
                    <Tooltip
                      formatter={(v: any) => peso(Number(v))}
                      labelFormatter={(label) => growthMode === "monthly" ? `Month: ${label}` : `Year: ${label}`}
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", color: "var(--popover-foreground)", borderRadius: 8, fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="var(--brand-gold-light)"
                      strokeWidth={2.5}
                      fill="url(#growthGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* ============ RIGHT COLUMN — Recent Activity ============ */}
        <aside className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-card">
          <details open>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between">
            <h2 className="text-lg font-bold">Recent Activity</h2>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </summary>

          {activity.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <>
              <ul className="scroll-box mt-4 divide-y divide-border">
                {activity.map((r, i) => (
                  <li key={i} className="flex items-start gap-3 py-3 animate-fade-in" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
                    <ActivityIcon type={r.icon} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold">{r.who}</p>
                        <p className={cn(
                          "shrink-0 text-sm font-bold tabular-nums",
                          r.direction === "in" ? "text-success" : "text-destructive",
                        )}>
                          {r.direction === "in" ? "" : "-"}{peso(r.amount)}
                        </p>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-muted-foreground">{r.kind}</p>
                        <Badge tone={r.badgeTone}>{r.badge}</Badge>
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{formatDate(r.ts)}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <Link to="/lender/activity" className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-border text-sm text-muted-foreground hover:text-primary">
                View activity logs
              </Link>
            </>
          )}
          </details>
        </aside>
      </div>

      <PendingCard start={(data as any).pending?.start ?? ""} rows={(data as any).pending?.rows ?? []} />

      <CloseYearCard />
    </div>
  );
}

/* --------- helpers --------- */

function compact(n: number) {
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (abs >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (abs >= 1e3) return Math.round(n / 1e3) + "K";
  return String(n);
}

function MiniStat({
  label, value, hint, icon: Icon, pct, barClass, tone,
}: {
  label: string; value: string; hint?: string; icon: any; pct: number; barClass: string; tone?: "destructive";
}) {
  return (
    <div className={cn(
      "relative min-w-0 overflow-hidden rounded-lg border bg-card p-5 shadow-card",
      tone === "destructive" ? "border-destructive/40" : "border-border",
    )}>
      <div className="flex items-start justify-between">
        <p className={cn("text-[11px] font-semibold uppercase tracking-wider", tone === "destructive" ? "text-destructive" : "text-muted-foreground")}>{label}</p>
        <div className={cn("grid h-8 w-8 place-items-center rounded-lg", tone === "destructive" ? "bg-destructive/15 text-destructive" : "bg-muted/50 text-muted-foreground")}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className={cn("mt-3 break-words text-xl font-bold tracking-tight tabular-nums xl:text-2xl", tone === "destructive" && "text-destructive")}>{value}</p>
      {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
        <div className={cn("h-full rounded-full", barClass)} style={{ width: `${pct === 0 ? 0 : Math.max(6, pct)}%` }} />
      </div>
    </div>
  );
}

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="grid min-h-52 place-items-center text-center">
      <div>
        <img src={brandLogo} alt="" className="mx-auto h-14 w-14 rounded-full opacity-20 grayscale" />
        <p className="mt-3 text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" aria-label="Loading dashboard">
      <div className="space-y-5">
        <Skeleton className="h-52 w-full rounded-lg" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-32 rounded-lg" />)}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg md:col-span-2" />
        </div>
        <Skeleton className="h-80 rounded-lg" />
      </div>
      <Skeleton className="min-h-96 rounded-lg" />
    </div>
  );
}

function ActivityIcon({ type }: { type: string }) {
  if (type === "up") {
    return (
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success/15 text-success">
        <ArrowUp className="h-4 w-4" />
      </div>
    );
  }
  if (type === "down") {
    return (
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-destructive/15 text-destructive">
        <ArrowDown className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
      <PiggyBank className="h-4 w-4" />
    </div>
  );
}

function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  const cls = {
    success: "bg-success/15 text-success",
    primary: "bg-primary/15 text-primary",
    warning: "bg-warning/15 text-warning",
    destructive: "bg-destructive/15 text-destructive",
  }[tone as "success"] ?? "bg-muted text-muted-foreground";
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider", cls)}>
      {children}
    </span>
  );
}
