import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getBackupData } from "@/lib/members.functions";
import { closeYear, type YearClose } from "@/lib/year-close.functions";
import { peso, formatDate } from "@/lib/format";

export function CloseYearCard({ cash, collected, interest, closes }: { cash: number; collected: number; interest: number; closes: YearClose[] }) {
  const backup = useServerFn(getBackupData);
  const close = useServerFn(closeYear);
  const client = useQueryClient();
  const [carry, setCarry] = useState("");
  const [confirm, setConfirm] = useState("");
  const carryOver = Number(carry);
  const payout = Math.round((cash - carryOver) * 100) / 100;
  const valid = carry !== "" && carryOver >= 0 && payout >= 0;

  const mut = useMutation({
    mutationFn: async () => {
      // Save the Excel record first; the year only closes if this works.
      const data = await backup();
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      Object.entries(data as Record<string, any[]>).forEach(([sheet, rows]) =>
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows ?? []), sheet.slice(0, 31)));
      XLSX.writeFile(wb, `year-end-record-${new Date().toISOString().slice(0, 10)}.xlsx`);
      return close({ data: { confirm: "CLOSE", collected, interest, payout, carryOver } });
    },
    onSuccess: async () => { setCarry(""); setConfirm(""); await client.invalidateQueries(); toast.success("Year closed"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-5">
      <h2 className="font-semibold">Close Year &amp; Start New Year</h2>
      <p className="text-sm text-muted-foreground">
        Record today’s collections first: anything dated today or earlier stays in the old year. An Excel record downloads,
        then collected and interest totals restart at zero. Unpaid loans stay owed. This cannot be undone here.
      </p>
      <p className="text-sm">Cash on hand now: <b>{peso(cash)}</b></p>
      <Input aria-label="Carry-over amount" type="number" min="0" step="0.01" placeholder="Carry-over to new year (0 if none)" value={carry} onChange={(e) => setCarry(e.target.value)} />
      {carry !== "" && <p className="text-sm">{valid ? <>Paid out to members: <b>{peso(payout)}</b></> : "Carry-over must be between 0 and the cash on hand."}</p>}
      <Input aria-label="Type CLOSE to confirm" placeholder="Type CLOSE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      <Button variant="destructive" disabled={!valid || confirm !== "CLOSE" || mut.isPending} onClick={() => mut.mutate()}>
        {mut.isPending ? "Saving…" : "Save record and close year"}
      </Button>
      {closes.map((c) => (
        <p key={c.year} className="border-t border-border pt-2 text-sm">
          <b>{c.year}</b> closed {formatDate(c.date)} · Collected {peso(c.collected)} · Interest {peso(c.interest)} · Paid out {peso(c.payout)} · Carried {peso(c.carryOver)}
        </p>
      ))}
    </section>
  );
}
