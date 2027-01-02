import { CloseYearCard } from "@/components/CloseYearCard";
import { todayPH } from "@/lib/format";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBackupData } from "@/lib/members.functions";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/backup")({
  head: () => pageMeta("Backup", "Download and safeguard Best Duo Sinking Fund financial records."),
  component: BackupPage,
});

function BackupPage() {
  const backupFn = useServerFn(getBackupData);
  const exportMut = useMutation({
    mutationFn: async () => {
      const data = await backupFn();
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      Object.entries(data as Record<string, any[]>).forEach(([sheet, rows]) => {
        const ws = XLSX.utils.json_to_sheet(rows ?? []);
        XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
      });
      XLSX.writeFile(wb, `sinking-fund-backup-${todayPH()}.xlsx`);
    },
    onSuccess: () => toast.success("Backup downloaded"),
    onError: (e: any) => toast.error(e?.message ?? "Backup failed"),
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="glass-card rounded-2xl p-8">
        <div className="mb-4 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-primary text-white shadow-glow">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Excel Backup</h2>
            <p className="text-sm text-muted-foreground">Download a full snapshot of members, loans, and payments.</p>
          </div>
        </div>
        <Button onClick={() => exportMut.mutate()} disabled={exportMut.isPending}>
          {exportMut.isPending ? "Preparing…" : "Download Excel backup"}
        </Button>
      </div>
      <details className="rounded-lg border border-border bg-card">
        <summary className="min-h-11 cursor-pointer p-4 text-sm font-semibold">Year-end tools (used once a year)</summary>
        <div className="p-2"><CloseYearCard /></div>
      </details>
    </div>
  );
}
