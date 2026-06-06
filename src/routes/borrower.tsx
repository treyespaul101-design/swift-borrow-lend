import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import seed from "@/data/seed.json";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";
import { Wallet, TrendingDown, Calendar, BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/borrower")({
  head: () => ({
    meta: [
      { title: "Borrower Dashboard — Sinking Fund Tracker" },
      { name: "description", content: "View your contributions, loans, and payment history." },
    ],
  }),
  component: BorrowerPage,
});

function BorrowerPage() {
  const [memberId, setMemberId] = useState<string>(seed.members[0]?.id ?? "");
  const member = useMemo(() => seed.members.find((m: any) => m.id === memberId), [memberId]);
  const loans = useMemo(
    () =>
      seed.loans.filter((l: any) =>
        member?.name && l.borrower?.toLowerCase().includes(member.name.toLowerCase()),
      ),
    [member],
  );
  const myLoanIds = loans.map((l: any) => l.id);
  const payments = seed.payments.filter((p: any) => myLoanIds.includes(p.loanId));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Borrower</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">My Dashboard</h1>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Viewing as</span>
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="min-w-[12rem] rounded-md border border-input bg-card px-3 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-ring"
          >
            {seed.members.map((m: any) => (
              <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
            ))}
          </select>
        </label>
      </header>

      {member && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Total Paid" value={peso(member.totalPaid)} icon={Wallet} tone="positive" />
            <StatCard label="Expected To Date" value={peso(member.expected)} icon={Calendar} />
            <StatCard
              label={member.balance >= 0 ? "Advance" : "Behind"}
              value={peso(Math.abs(member.balance))}
              tone={member.balance < 0 ? "negative" : "positive"}
              icon={member.balance < 0 ? TrendingDown : BadgeCheck}
            />
            <StatCard label="Regular Amount" value={peso(member.regular)} hint={`Last paid ${formatDate(member.lastPayment)}`} />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h2 className="text-sm font-semibold tracking-tight">Contribution History</h2>
              <p className="mt-1 text-xs text-muted-foreground">Payments recorded per collection date.</p>
              <div className="mt-4 overflow-hidden rounded-md border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-secondary/50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {member.payments.length === 0 && (
                      <tr><td colSpan={2} className="px-3 py-6 text-center text-sm text-muted-foreground">No payments yet.</td></tr>
                    )}
                    {member.payments.map((p: any, i: number) => (
                      <tr key={i} className={cn("border-b border-border last:border-0", i % 2 && "bg-muted/30")}>
                        <td className="px-3 py-2">{formatDate(p.date)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-medium">{peso(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {member.notes && (
                <p className="mt-3 text-xs text-muted-foreground"><span className="font-medium text-foreground">Note: </span>{member.notes}</p>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h2 className="text-sm font-semibold tracking-tight">Loans</h2>
              <p className="mt-1 text-xs text-muted-foreground">Active and historical borrowings.</p>

              {loans.length === 0 ? (
                <div className="mt-6 rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No loans on record for this member.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {loans.map((l: any) => (
                    <div key={l.id} className="rounded-md border border-border p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold">{l.id} · {peso(l.principal)}</div>
                          <div className="text-xs text-muted-foreground">Opened {formatDate(l.date)}</div>
                        </div>
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
                          l.status === "Active" ? "bg-accent/15 text-accent" : "bg-success/15 text-success")}>
                          {l.status}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <div className="text-muted-foreground">Outstanding</div>
                          <div className="font-semibold tabular-nums">{peso(l.outstanding)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Monthly Interest</div>
                          <div className="font-semibold tabular-nums">{peso(l.monthlyInterest)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Interest Paid</div>
                          <div className="font-semibold tabular-nums text-success">{peso(l.interestPaid)}</div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {payments.length > 0 && (
                    <div>
                      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment History</h3>
                      <div className="mt-2 overflow-hidden rounded-md border border-border">
                        <table className="w-full text-sm">
                          <thead className="bg-secondary/50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Principal</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Interest</th>
                            </tr>
                          </thead>
                          <tbody>
                            {payments.map((p: any, i: number) => (
                              <tr key={p.id} className={cn("border-b border-border last:border-0", i % 2 && "bg-muted/30")}>
                                <td className="px-3 py-2">{formatDate(p.date)}</td>
                                <td className="px-3 py-2 text-right tabular-nums">{peso(p.principal)}</td>
                                <td className="px-3 py-2 text-right tabular-nums">{peso(p.interest)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
