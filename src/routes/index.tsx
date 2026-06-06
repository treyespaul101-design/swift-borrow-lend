import { createFileRoute, Link } from "@tanstack/react-router";
import { Landmark, Users, ArrowRight, Wallet, HandCoins } from "lucide-react";
import seed from "@/data/seed.json";
import { StatCard } from "@/components/StatCard";
import { peso, formatDate } from "@/lib/format";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — Sinking Fund Tracker" },
      { name: "description", content: "Choose lender or borrower dashboard." },
    ],
  }),
  component: Index,
});

function Index() {
  const s = seed.summary as Record<string, any>;
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Sinking Fund Overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          As of {formatDate(s["As Of Date"])} · {s["Total Members"]} members · {s["Active Borrowers"]} active borrowers
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Contributions Paid" value={peso(s["Total Contributions Paid"])} icon={Wallet} />
        <StatCard label="Expected To Date" value={peso(s["Expected Contributions To Date"])} />
        <StatCard label="Principal Released" value={peso(s["Principal Released"])} icon={HandCoins} tone="accent" />
        <StatCard label="Outstanding Principal" value={peso(s["Outstanding Principal"])} tone="negative" />
        <StatCard label="Interest Collected" value={peso(s["Interest Collected"])} tone="positive" />
        <StatCard label="Monthly Interest Due" value={peso(s["Monthly Interest Due"])} />
        <StatCard label="Member Balance" value={peso(s["Member Balance / Advance"])} />
        <StatCard label="Cash Available" value={peso(s["Cash Available"])} tone={Number(s["Cash Available"]) < 0 ? "negative" : "positive"} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <DashCard
          to="/lender"
          icon={Landmark}
          title="Lender Dashboard"
          desc="Manage contributions, view loan portfolio, track interest collected, and monitor cash position."
        />
        <DashCard
          to="/borrower"
          icon={Users}
          title="Borrower Dashboard"
          desc="View your contributions, outstanding loan balance, monthly interest due, and payment history."
        />
      </section>
    </div>
  );
}

function DashCard({
  to, icon: Icon, title, desc,
}: { to: string; icon: any; title: string; desc: string }) {
  return (
    <Link
      to={to}
      className="group flex flex-col rounded-lg border border-border bg-card p-6 shadow-sm transition-all hover:border-accent hover:shadow-md"
    >
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground">
          <Icon className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{desc}</p>
      <div className="mt-4 flex items-center gap-1 text-sm font-medium text-accent">
        Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
