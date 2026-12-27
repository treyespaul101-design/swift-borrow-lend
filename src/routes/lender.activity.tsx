import { RecentActivity } from "@/components/RecentActivity";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportsBundle } from "@/lib/reports.functions";
import { History } from "lucide-react";
import { useMemo, useState } from "react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/activity")({
  head: () => pageMeta("Activity Logs", "Review contribution, lending, and payment activity across Best Duo Sinking Fund."),
  component: ActivityPage,
});

function ActivityPage() {
  const bundleFn = useServerFn(getReportsBundle);
  const { data, isLoading } = useQuery<any>({ queryKey: ["reportsBundle"], queryFn: () => bundleFn() as any });
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    if (!data) return [];
    const log = data.activityLog ?? [];
    const term = q.trim().toLowerCase();
    return term
      ? log.filter((r: any) =>
          [r.action, r.notes, r.admin_username].filter(Boolean).some((s: string) => s.toLowerCase().includes(term)),
        )
      : log;
  }, [data, q]);

  return (
    <div className="space-y-4 animate-fade-in">
      <RecentActivity />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">System</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold"><History className="h-6 w-6 text-primary" /> Activity Logs</h1>
        </div>
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Filter events…"
          className="h-10 w-full max-w-xs rounded-xl border border-border bg-muted/40 px-3 text-sm outline-none focus:border-primary/50"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">When</th>
                <th className="px-4 py-3 text-left">Admin</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>}
              {!isLoading && rows.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No activity yet.</td></tr>}
              {rows.map((r: any) => (
                <tr key={r.id} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium">{r.admin_username}</td>
                  <td className="px-4 py-2.5">{r.action}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.notes ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
