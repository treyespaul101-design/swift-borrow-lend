import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminOverview, getBackupData } from "@/lib/members.functions";
import { importSeedData } from "@/lib/seed.functions";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";
import { Wallet, HandCoins, TrendingUp, AlertCircle, Users, Database, FileSpreadsheet, UserPlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lender/")({
  head: () => ({ meta: [{ title: "Admin Dashboard — Sinking Fund" }] }),
  component: AdminOverview,
});

const PIE_COLORS = ["oklch(0.55 0.12 240)", "oklch(0.55 0.2 27)", "oklch(0.72 0.15 75)", "oklch(0.58 0.13 155)"];

function AdminOverview() {
  const fn = useServerFn(getAdminOverview);
  const seedFn = useServerFn(importSeedData);
  const backupFn = useServerFn(getBackupData);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["adminOverview"], queryFn: () => fn() });
  const seedMut = useMutation({
    mutationFn: () => seedFn({}),
    onSuccess: () => qc.invalidateQueries(),
  });
  const exportMut = useMutation({
    mutationFn: async () => {
      const payload: any = await backupFn();
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.summary), "Summary");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.members), "Members");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.contributions), "Contributions");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.loans), "Loans");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.payments), "Loan Payments");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.outsiders ?? []), "Outsiders");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.outsiderLoans ?? []), "Outsider Loans");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payload.outsiderPayments ?? []), "Outsider Payments");
      const stamp = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `sinking-fund-backup-${stamp}.xlsx`);
    },
    onSuccess: () => toast.success("Excel backup downloaded"),
    onError: (e: any) => toast.error(e?.message ?? "Export failed"),
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (error || !data) return <div className="text-sm text-destructive">{(error as Error)?.message || "Failed"}</div>;

  const t = data.totals;
  const ot = (data as any).outsiderTotals ?? { borrowers: 0, balance: 0, interestDue: 0, interestCollected: 0 };
  const reminders = (data as any).interestReminders ?? [];
  const memberById = new Map<string, any>((data.members as any[]).map((m) => [m.id, m]));
  const pieData = [
    { name: "Available Fund", value: Math.max(0, t.availableFund) },
    { name: "Member Loan Balance", value: Math.max(0, t.outstanding) },
    { name: "Outsider Loan Balance", value: Math.max(0, ot.balance) },
    { name: "Interest Collected", value: Math.max(0, t.interestPaid + ot.interestCollected) },
  ];

  const empty = (data.members as any[]).length === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Fund Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/lender/members"><Users className="mr-1 h-4 w-4" /> Manage Members</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/lender/outsiders"><UserPlus2 className="mr-1 h-4 w-4" /> Outsider Borrowers</Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportMut.mutate()} disabled={exportMut.isPending}>
            <FileSpreadsheet className="mr-1 h-4 w-4" /> {exportMut.isPending ? "Exporting…" : "Export Excel Backup"}
          </Button>
          {empty && (
            <Button size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
              <Database className="mr-1 h-4 w-4" /> {seedMut.isPending ? "Importing…" : "Import seed data"}
            </Button>
          )}
        </div>
      </header>

      {seedMut.error && <p className="text-sm text-destructive">{(seedMut.error as Error).message}</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Fund Collected" value={peso(t.totalCollected)} icon={Wallet} tone="positive" />
        <StatCard label="Available Balance" value={peso(t.availableFund)} icon={Wallet} tone={t.availableFund < 0 ? "negative" : "positive"} />
        <StatCard label="Outstanding Loans" value={peso(t.outstanding)} icon={HandCoins} tone={t.outstanding > 0 ? "negative" : undefined} />
        <StatCard label="Interest Collected" value={peso(t.interestPaid)} icon={TrendingUp} tone="positive" />
        <StatCard label="Active Members" value={t.activeMembers} icon={Users} />
        <StatCard label="Active Borrowers" value={t.borrowers} icon={Users} />
        <StatCard label="Active Loans" value={t.activeLoans} icon={HandCoins} />
        <StatCard label="Pending Contributions" value={peso(t.totalPending)} icon={AlertCircle} tone={t.totalPending > 0 ? "negative" : undefined} />
      </div>

      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Outsider Loans</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/lender/outsiders">Manage →</Link></Button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Outsider Borrowers" value={ot.borrowers} icon={UserPlus2} />
          <StatCard label="Outsider Loan Balance" value={peso(ot.balance)} icon={HandCoins} tone={ot.balance > 0 ? "negative" : undefined} />
          <StatCard label="Outsider Interest Due" value={peso(ot.interestDue)} icon={AlertCircle} tone={ot.interestDue > 0 ? "negative" : undefined} />
          <StatCard label="Outsider Interest Collected" value={peso(ot.interestCollected)} icon={TrendingUp} tone="positive" />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4 shadow-sm lg:col-span-1">
          <h2 className="mb-2 text-sm font-semibold">Fund Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => peso(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Panel title="Recent Contributions" empty="No contributions yet.">
            {data.recentContributions.map((c: any, i: number) => (
              <Row key={i} left={memberById.get(c.member_id)?.name ?? c.member_id} subleft={formatDate(c.date)} right={peso(Number(c.amount))} />
            ))}
          </Panel>

          <Panel title="Recent Loan Payments" empty="No loan payments yet.">
            {data.recentPayments.map((p: any, i: number) => (
              <Row
                key={i}
                left={memberById.get(p.loans?.member_id)?.name ?? "—"}
                subleft={formatDate(p.date)}
                right={`${peso(Number(p.principal_paid) + Number(p.interest_paid))} (int ${peso(Number(p.interest_paid))})`}
              />
            ))}
          </Panel>

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="Overdue Loans" empty="None overdue.">
              {data.overdueLoans.map((l: any) => (
                <Row key={l.id} left={memberById.get(l.member_id)?.name ?? "—"} subleft={`Loan ${formatDate(l.loan_date)}`} right={peso(Number(l.principal))} tone="negative" />
              ))}
            </Panel>
            <Panel title="Monthly Interest Reminders" empty="No interest due.">
              {reminders.map((r: any, i: number) => {
                const today = new Date().toISOString().slice(0, 10);
                const tone: "negative" | undefined = r.interestDue > 0 && r.nextInterestDate <= today ? "negative" : undefined;
                const tag = r.interestDue > 0 && r.nextInterestDate <= today ? "Interest Due" : "Upcoming Interest";
                return (
                  <li key={i} className="flex flex-col gap-0.5 border-b border-border py-2 text-sm last:border-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate font-medium">{r.name} <span className="ml-1 text-xs text-muted-foreground">({r.type === "Outsider Borrower" ? "Outsider" : "Member"})</span></div>
                      <div className={cn("shrink-0 text-xs font-medium", tone === "negative" ? "text-destructive" : "text-muted-foreground")}>{tag}</div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Next: {formatDate(r.nextInterestDate)} · Bal {peso(r.balance)}</span>
                      <span className={cn("font-medium", tone === "negative" && "text-destructive")}>Due {peso(r.interestDue)}</span>
                    </div>
                    {r.referredBy && <div className="text-xs text-muted-foreground">Referred by {r.referredBy}</div>}
                  </li>
                );
              })}
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, children, empty }: { title: string; children: React.ReactNode; empty: string }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {has ? <ul className="divide-y divide-border">{children}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}
function Row({ left, subleft, right, tone }: { left: string; subleft?: string; right: string; tone?: "negative" }) {
  return (
    <li className="flex items-center justify-between gap-2 py-2 text-sm">
      <div className="min-w-0">
        <div className="truncate font-medium">{left}</div>
        {subleft && <div className="text-xs text-muted-foreground">{subleft}</div>}
      </div>
      <div className={cn("shrink-0 tabular-nums font-medium", tone === "negative" && "text-destructive")}>{right}</div>
    </li>
  );
}
