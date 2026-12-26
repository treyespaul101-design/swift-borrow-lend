import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyDashboard } from "@/lib/members.functions";
import { getOutsiderDashboard } from "@/lib/auth.functions";
import { computeLoanState, nextInterestDate } from "@/lib/loan-math";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";
import { Wallet, HandCoins, TrendingUp, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/use-auth";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/borrower")({
  head: () => pageMeta("My Account", "View your Best Duo Sinking Fund contributions, balances, loans, and referred borrowers."),
  component: BorrowerPage,
});

function BorrowerPage() {
  const { data: user } = useCurrentUser();
  return user?.kind === "outsider" ? <OutsiderDashboard id={user.outsiderId} /> : <MyDashboard />;
}

function OutsiderDashboard({ id }: { id: string }) {
  const fn = useServerFn(getOutsiderDashboard);
  const { data, isLoading, error } = useQuery({
    queryKey: ["outsiderDashboard", id],
    queryFn: () => fn({ data: {} }),
  });
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (error || !data) return <div className="text-sm text-destructive">{(error as Error)?.message || "Failed to load"}</div>;

  return (
    <div className="space-y-6">
      <header className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Borrower</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{data.borrower.name}</h1>
        <button type="button" onClick={() => window.print()} className="no-print mt-3 h-11 rounded-md border border-border px-4 text-sm font-medium">Print statement</button>
        <p className="hidden text-xs print:block">Statement printed {formatDate(new Date().toISOString())}</p>
      </header>
      {data.loans.length === 0 && <p className="text-sm text-muted-foreground">No loans on record.</p>}
      {data.loans.map((l: any) => {
        const st = computeLoanState(l, l.payments);
        return (
          <Section key={l.id} title={`Loan · ${peso(Number(l.principal))} · released ${formatDate(l.loan_date)}`}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Remaining" value={peso(st.remaining)} icon={HandCoins} />
              <StatCard label="Interest Due" value={peso(st.interestDue)} icon={AlertCircle} />
              <StatCard label="Credit" value={peso(st.creditBalance + st.advanceInterest)} icon={Wallet} />
              <StatCard label="Next Interest Date" value={st.remaining > 0 ? formatDate(nextInterestDate(l.loan_date)) : "—"} icon={TrendingUp} />
            </div>
            {l.payments.length > 0 && (
              <SimpleTable
                head={["Date", "Principal", "Interest", "Notes"]}
                rows={[...l.payments]
                  .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))
                  .map((p: any) => [formatDate(p.date), peso(Number(p.principal_paid)), peso(Number(p.interest_paid)), p.notes ?? "—"])}
                alignRight={[1, 2]}
              />
            )}
          </Section>
        );
      })}
    </div>
  );
}

function MyDashboard() {
  const { data: currentUser, isLoading: authLoading } = useCurrentUser();
  const fn = useServerFn(getMyDashboard);
  const member = currentUser?.kind === "member" ? currentUser : null;
  const { data, isLoading, error } = useQuery({
    queryKey: ["myDashboard", member?.memberId],
    enabled: !!member,
    queryFn: async () => {
      if (!member) throw new Error("Not signed in");
      return fn({ data: {} });
    },
  });

  if (authLoading || isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!member) return <div className="text-sm text-muted-foreground">Redirecting…</div>;
  if (error || !data) return <div className="text-sm text-destructive">{(error as Error)?.message || "Failed to load"}</div>;

  const m: any = data.member;
  const contribs = data.contributions as any[];
  const loans = data.loans as any[];
  const referredOutsiders = ((data as any).referredOutsiders ?? []) as any[];

  const totalPaid = contribs.reduce((s, c) => s + Number(c.amount), 0);
  const expected = Number(m.starting_balance || 0); // simple expected
  const balance = totalPaid - expected;
  const advance = balance > 0 ? balance : 0;
  const pending = balance < 0 ? -balance : 0;

  const states = loans.map((l) => computeLoanState(l, l.loan_payments ?? []));
  const loanBalance = states.reduce((s, st) => s + st.remaining, 0);
  const interestPaid = states.reduce((s, st) => s + st.interestPaid, 0);
  const open = loans
    .map((l) => ({ l, st: computeLoanState(l, l.loan_payments ?? []) }))
    .filter(({ st }) => st.remaining > 0 || st.interestDue > 0);
  const interestDue = open.reduce((s, { st }) => s + st.interestDue, 0);
  const nextDue = open
    .filter(({ st }) => st.remaining > 0)
    .map(({ l }) => nextInterestDate(l.loan_date))
    .sort()[0];

  return (
    <div className="space-y-6">
      <header className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Member</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{m.name}</h1>
        <button type="button" onClick={() => window.print()} className="no-print mt-3 h-11 rounded-md border border-border px-4 text-sm font-medium">Print statement</button>
        <p className="hidden text-xs print:block">Statement printed {formatDate(new Date().toISOString())}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-foreground">{m.member_code}</span>
          <StatusBadge status={m.status} />
          {m.contact && <span>· {m.contact}</span>}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Paid" value={peso(totalPaid)} icon={Wallet} tone="positive" />
        <StatCard label="Regular Amount" value={peso(m.regular_amount)} icon={TrendingUp} />
        <StatCard label="Advance Balance" value={peso(advance)} icon={HandCoins} tone="positive" />
        <StatCard label="Pending Balance" value={peso(pending)} icon={AlertCircle} tone={pending > 0 ? "negative" : undefined} />
      </div>

      {loans.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Loan Balance" value={peso(loanBalance)} icon={HandCoins} tone={loanBalance > 0 ? "negative" : undefined} />
          <StatCard label="Interest Paid" value={peso(interestPaid)} icon={TrendingUp} tone="positive" />
          <StatCard label="Interest Due" value={peso(interestDue)} icon={AlertCircle} />
          <StatCard label="Next Interest Date" value={nextDue ? formatDate(nextDue) : "—"} icon={AlertCircle} />
        </div>
      )}

      <Section title="Contribution History">
        <SimpleTable
          empty="No contributions yet."
          head={["Date", "Amount", "Notes"]}
          rows={contribs.map((c) => [formatDate(c.date), peso(Number(c.amount)), c.notes ?? "—"])}
          alignRight={[1]}
        />
      </Section>

      <Section title="Loans">
        {loans.length === 0 ? (
          <p className="text-sm text-muted-foreground">No loans on record.</p>
        ) : (
          loans.map((l) => {
            const principalPaid = (l.loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.principal_paid || 0), 0);
            const intPaid = (l.loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.interest_paid || 0), 0);
            const remaining = Math.max(0, Number(l.principal) - principalPaid);
            return (
              <div key={l.id} className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">Loan · {peso(Number(l.principal))}</div>
                    <div className="text-xs text-muted-foreground">
                      Released {formatDate(l.loan_date)} · {Number(l.monthly_interest_rate ?? 0.05) * 100}% monthly on balance
                    </div>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div><div className="text-xs text-muted-foreground">Remaining</div><div className="font-semibold tabular-nums">{peso(remaining)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Principal Paid</div><div className="tabular-nums">{peso(principalPaid)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Interest Paid</div><div className="tabular-nums">{peso(intPaid)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Due</div><div>{l.due_date ? formatDate(l.due_date) : "—"}</div></div>
                </div>
                {(l.loan_payments ?? []).length > 0 && (
                  <SimpleTable
                    head={["Date", "Principal", "Interest", "Notes"]}
                    rows={(l.loan_payments ?? [])
                      .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))
                      .map((p: any) => [formatDate(p.date), peso(Number(p.principal_paid)), peso(Number(p.interest_paid)), p.notes ?? "—"])}
                    alignRight={[1, 2]}
                  />
                )}
              </div>
            );
          })
        )}
      </Section>
      <ReferredBorrowersSection rows={referredOutsiders} />
    </div>
  );
}

function ReferredBorrowersSection({ rows }: { rows: any[] }) {
  if (!rows || rows.length === 0) return null;
  const items = rows.map((o) => {
    const loans = (o.outsider_loans ?? []) as any[];
    const principal = loans.reduce((s, l) => s + Number(l.principal || 0), 0);
    const paid = loans.reduce(
      (s, l) =>
        s + (l.outsider_loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.principal_paid || 0), 0),
      0,
    );
    const remaining = Math.max(0, principal - paid);
    const anyActive = loans.some((l) => l.status !== "paid" && Math.max(0, Number(l.principal) - (l.outsider_loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.principal_paid || 0), 0)) > 0);
    return { o, principal, remaining, status: anyActive ? "Active" : "Paid" };
  });
  return (
    <Section title="Borrowers Under Your Name">
      <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-secondary/50">
            <tr>
              {["Borrower", "Relationship", "Original Loan", "Remaining Balance", "Status"].map((h, i) => (
                <th key={h} className={cn("border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground", (i === 2 || i === 3) && "text-right")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(({ o, principal, remaining, status }, ri) => (
              <tr key={o.id} className={cn("border-b border-border last:border-0", ri % 2 && "bg-muted/30")}>
                <td className="px-3 py-2 font-medium">{o.name}</td>
                <td className="px-3 py-2 text-muted-foreground">{o.relationship ?? "—"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{peso(principal)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{peso(remaining)}</td>
                <td className="px-3 py-2"><StatusBadge status={status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Read-only summary of outsider borrowers you referred. Contact admin for details.</p>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SimpleTable({
  head,
  rows,
  alignRight = [],
  empty,
}: {
  head: string[];
  rows: (string | number)[][];
  alignRight?: number[];
  empty?: string;
}) {
  if (rows.length === 0 && empty) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
      <table className="w-full min-w-[480px] text-sm">
        <thead className="bg-secondary/50">
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                className={cn(
                  "border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                  alignRight.includes(i) && "text-right",
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className={cn("border-b border-border last:border-0", ri % 2 && "bg-muted/30")}>
              {r.map((c, ci) => (
                <td
                  key={ci}
                  className={cn("px-3 py-2 align-middle", alignRight.includes(ci) && "text-right tabular-nums")}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toLowerCase();
  const tone =
    s === "active" ? "bg-accent/15 text-accent" :
    s === "paid" || s === "completed" ? "bg-success/15 text-success" :
    s === "overdue" ? "bg-destructive/15 text-destructive" :
    "bg-muted text-muted-foreground";
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize", tone)}>{status}</span>;
}
