import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminOverview } from "@/lib/members.functions";
import { peso, formatDate } from "@/lib/format";
import { BellRing } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/reminders")({
  head: () => pageMeta("Interest Reminders", "Review monthly member and outsider interest reminders."),
  component: RemindersPage,
});

type Filter = "all" | "members" | "outsiders";

function RemindersPage() {
  const fn = useServerFn(getAdminOverview);
  const { data, isLoading } = useQuery({ queryKey: ["adminOverview"], queryFn: () => fn() });
  const [filter, setFilter] = useState<Filter>("all");

  const reminders = ((data as any)?.interestReminders ?? []) as any[];
  const today = new Date().toISOString().slice(0, 10);
  const filtered = reminders.filter((r) => {
    if (filter === "members") return r.type === "Member Borrower";
    if (filter === "outsiders") return r.type === "Outsider Borrower";
    return true;
  });

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reports</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold"><BellRing className="h-6 w-6 text-primary" /> Interest Reminders</h1>
        </div>
        <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1 text-xs">
          {(["all", "members", "outsiders"] as Filter[]).map((f) => (
            <button
              key={f} onClick={() => setFilter(f)}
              className={cn("rounded-lg px-3 py-1.5 capitalize", filter === f ? "bg-gradient-primary text-white shadow-glow" : "text-muted-foreground hover:text-foreground")}
            >{f}</button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        {isLoading && <div className="p-6 text-sm text-muted-foreground">Loading…</div>}
        {!isLoading && filtered.length === 0 && (
          <div className="p-8 text-center text-sm text-muted-foreground">No interest reminders due.</div>
        )}
        <ul className="divide-y divide-border">
          {filtered.map((r, i) => {
            const overdue = r.interestDue > 0 && r.nextInterestDate <= today;
            return (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/20">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="truncate font-medium">{r.name}</span>
                    <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                      {r.type === "Outsider Borrower" ? "Outsider" : "Member"}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Next due {formatDate(r.nextInterestDate)} · Balance {peso(r.balance)}
                    {r.referredBy && ` · Referred by ${r.referredBy}`}
                  </div>
                </div>
                <div className={cn("shrink-0 text-right tabular-nums", overdue ? "text-destructive" : "text-muted-foreground")}>
                  <div className="text-sm font-semibold">{peso(r.interestDue)}</div>
                  <div className="text-[10px] uppercase tracking-wide">{overdue ? "Overdue" : "Upcoming"}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-xs text-muted-foreground">
        Tip: manage payments from the <Link to="/lender/members" className="text-primary hover:underline">Members</Link> or <Link to="/lender/outsiders" className="text-primary hover:underline">Outsider Borrowers</Link> pages.
      </p>
    </div>
  );
}
