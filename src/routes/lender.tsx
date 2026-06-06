import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import seed from "@/data/seed.json";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";
import { Wallet, HandCoins, TrendingUp, AlertCircle, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lender")({
  head: () => ({
    meta: [
      { title: "Lender Dashboard — Sinking Fund Tracker" },
      { name: "description", content: "Lender view of contributions, loans, and cash position." },
    ],
  }),
  component: LenderPage,
});

type Tab = "members" | "loans" | "payments";

function LenderPage() {
  const s = seed.summary as Record<string, any>;
  const [tab, setTab] = useState<Tab>("members");
  const [q, setQ] = useState("");

  const members = useMemo(
    () => seed.members.filter((m: any) => m.name?.toLowerCase().includes(q.toLowerCase())),
    [q],
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Lender</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">As of {formatDate(s["As Of Date"])}</p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Contributions Paid" value={peso(s["Total Contributions Paid"])} icon={Wallet} />
        <StatCard label="Principal Released" value={peso(s["Principal Released"])} icon={HandCoins} tone="accent" />
        <StatCard label="Interest Collected" value={peso(s["Interest Collected"])} icon={TrendingUp} tone="positive" />
        <StatCard label="Cash Available" value={peso(s["Cash Available"])} icon={AlertCircle}
          tone={Number(s["Cash Available"]) < 0 ? "negative" : "positive"} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <div className="flex gap-1">
          {(["members", "loans", "payments"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "border-b-2 px-3 py-2 text-sm font-medium capitalize transition-colors -mb-px",
                tab === t
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "payments" ? "Loan Payments" : t}
            </button>
          ))}
        </div>

        {tab === "members" && (
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search members..."
              className="w-full rounded-md border border-input bg-card py-1.5 pl-8 pr-3 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-ring"
            />
          </div>
        )}
      </div>

      {tab === "members" && <MembersTable rows={members} />}
      {tab === "loans" && <LoansTable />}
      {tab === "payments" && <PaymentsTable />}
    </div>
  );
}

function TableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
      <table className="w-full min-w-[640px] text-sm">{children}</table>
    </div>
  );
}

const th = "border-b border-border px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const td = "px-3 py-2.5 align-middle";

function MembersTable({ rows }: { rows: any[] }) {
  return (
    <TableShell>
      <thead className="bg-secondary/50">
        <tr>
          <th className={th}>Member</th>
          <th className={th}>Regular</th>
          <th className={th + " text-right"}>Total Paid</th>
          <th className={th + " text-right"}>Expected</th>
          <th className={th + " text-right"}>Balance</th>
          <th className={th}>Last Payment</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((m, i) => (
          <tr key={m.id} className={cn("border-b border-border last:border-0", i % 2 && "bg-muted/30")}>
            <td className={td}>
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-muted-foreground">{m.id}</div>
            </td>
            <td className={td}>{peso(m.regular)}</td>
            <td className={td + " text-right tabular-nums"}>{peso(m.totalPaid)}</td>
            <td className={td + " text-right tabular-nums text-muted-foreground"}>{peso(m.expected)}</td>
            <td className={cn(td, "text-right tabular-nums font-medium",
              m.balance < 0 ? "text-destructive" : m.balance > 0 ? "text-success" : "")}>
              {peso(m.balance)}
            </td>
            <td className={td + " text-muted-foreground"}>{formatDate(m.lastPayment)}</td>
          </tr>
        ))}
        {rows.length === 0 && (
          <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-muted-foreground">No members found.</td></tr>
        )}
      </tbody>
    </TableShell>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === "Active" ? "bg-accent/15 text-accent"
    : status.includes("Closed") ? "bg-success/15 text-success"
    : "bg-muted text-muted-foreground";
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{status}</span>;
}

function LoansTable() {
  return (
    <TableShell>
      <thead className="bg-secondary/50">
        <tr>
          <th className={th}>Borrower</th>
          <th className={th}>Date</th>
          <th className={th + " text-right"}>Principal</th>
          <th className={th + " text-right"}>Outstanding</th>
          <th className={th + " text-right"}>Interest Paid</th>
          <th className={th + " text-right"}>Monthly Due</th>
          <th className={th}>Status</th>
        </tr>
      </thead>
      <tbody>
        {seed.loans.map((l: any, i) => (
          <tr key={l.id} className={cn("border-b border-border last:border-0", i % 2 && "bg-muted/30")}>
            <td className={td}>
              <div className="font-medium">{l.borrower}</div>
              <div className="text-xs text-muted-foreground">{l.id}</div>
            </td>
            <td className={td + " text-muted-foreground"}>{formatDate(l.date)}</td>
            <td className={td + " text-right tabular-nums"}>{peso(l.principal)}</td>
            <td className={td + " text-right tabular-nums font-medium"}>{peso(l.outstanding)}</td>
            <td className={td + " text-right tabular-nums text-success"}>{peso(l.interestPaid)}</td>
            <td className={td + " text-right tabular-nums"}>{peso(l.monthlyInterest)}</td>
            <td className={td}><StatusBadge status={l.status} /></td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

function PaymentsTable() {
  return (
    <TableShell>
      <thead className="bg-secondary/50">
        <tr>
          <th className={th}>Date</th>
          <th className={th}>Borrower</th>
          <th className={th}>Loan</th>
          <th className={th + " text-right"}>Principal</th>
          <th className={th + " text-right"}>Interest</th>
          <th className={th + " text-right"}>Total</th>
        </tr>
      </thead>
      <tbody>
        {seed.payments.map((p: any, i) => (
          <tr key={p.id} className={cn("border-b border-border last:border-0", i % 2 && "bg-muted/30")}>
            <td className={td + " text-muted-foreground"}>{formatDate(p.date)}</td>
            <td className={td + " font-medium"}>{p.borrower}</td>
            <td className={td + " text-muted-foreground"}>{p.loanId}</td>
            <td className={td + " text-right tabular-nums"}>{peso(p.principal)}</td>
            <td className={td + " text-right tabular-nums"}>{peso(p.interest)}</td>
            <td className={td + " text-right tabular-nums font-semibold"}>{peso(p.total)}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}
