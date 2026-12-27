import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, ChevronDown, PiggyBank } from "lucide-react";
import { getReportsBundle } from "@/lib/reports.functions";
import { formatDate, peso } from "@/lib/format";
import { cn } from "@/lib/utils";

export function RecentActivity() {
  const bundleFn = useServerFn(getReportsBundle);
  const { data: bundle } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });
  const memberById = useMemo(() => new Map<string, any>((bundle?.members ?? []).map((m: any) => [m.id, m])), [bundle]);
  const outsiderById = useMemo(() => new Map<string, any>((bundle?.outsiders ?? []).map((o: any) => [o.id, o])), [bundle]);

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

  return (
    <details open className="rounded-lg border border-border bg-card p-5">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between">
        <h2 className="text-lg font-bold">Recent transactions</h2>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </summary>
      {activity.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No activity yet.</p>}
      <ul className="scroll-box mt-3 divide-y divide-border">
        {activity.map((r, i) => (
          <li key={i} className="flex items-start gap-3 py-3">
            <ActivityIcon type={r.icon} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2 text-sm font-semibold">
                <span className="truncate">{r.who}</span>
                <span className={cn("shrink-0 tabular-nums", r.direction === "in" ? "text-success" : "text-destructive")}>
                  {r.direction === "in" ? "" : "-"}{peso(r.amount)}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span>{r.kind} · {formatDate(r.ts)}</span>
                <Badge tone={r.badgeTone}>{r.badge}</Badge>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </details>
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
