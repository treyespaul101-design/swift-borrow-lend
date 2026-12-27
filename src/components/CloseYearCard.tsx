import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { closeYear, getPastYear, listPastYears, previewYearClose } from "@/lib/year-close.functions";
import { buildYearBackup, downloadYearBackup } from "@/lib/year-backup";
import { peso, formatDate } from "@/lib/format";

export function CloseYearCard() {
  const previewFn = useServerFn(previewYearClose);
  const closeFn = useServerFn(closeYear);
  const listFn = useServerFn(listPastYears);
  const pastFn = useServerFn(getPastYear);
  const client = useQueryClient();
  const preview = useQuery({ queryKey: ["yearPreview"], queryFn: () => previewFn() });
  const past = useQuery({ queryKey: ["pastYears"], queryFn: () => listFn() });
  const [carry, setCarry] = useState("");
  const [confirm, setConfirm] = useState("");

  const p = preview.data;
  const cash = p?.totals.cash ?? 0;
  const carryOver = Number(carry);
  const payout = Math.round((cash - carryOver) * 100) / 100;
  const valid = carry !== "" && carryOver >= 0 && payout >= 0;

  const mut = useMutation({
    mutationFn: async () => {
      // Download the record first; the year only closes if this works.
      downloadYearBackup(await buildYearBackup(p!.snapshot), p!.year);
      return closeFn({ data: { year: p!.year, fingerprint: p!.fingerprint, carryOver, confirm } });
    },
    onSuccess: async () => { setCarry(""); setConfirm(""); await client.invalidateQueries(); toast.success("Year closed"); },
    onError: (e: Error) => { toast.error(e.message); void preview.refetch(); },
  });

  const exportPast = async (year: number) => {
    try {
      const row = await pastFn({ data: { year } });
      downloadYearBackup(await buildYearBackup(row.snapshot), year);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-5">
      <h2 className="font-semibold">Close Year &amp; Start New Year</h2>
      {preview.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {preview.error && <p className="text-sm text-destructive">{preview.error.message}</p>}
      {p && (
        <>
          <p className="text-sm text-muted-foreground">
            Record today’s collections first: anything dated today or earlier stays in {p.year}. An Excel record downloads,
            a permanent copy is saved, then collected and interest totals restart at zero. Unpaid loans stay owed.
          </p>
          <p className="text-sm">
            Fund year <b>{p.year}</b> · Collected {peso(p.totals.collected)} · Interest {peso(p.totals.interest)} · Cash on hand <b>{peso(cash)}</b>
          </p>
          {!p.canClose && <p className="text-sm">{p.year} cannot be closed yet.</p>}
          <Input aria-label="Carry-over amount" type="number" min="0" step="0.01" placeholder="Carry-over to new year (0 if none)" value={carry} onChange={(e) => setCarry(e.target.value)} />
          {carry !== "" && <p className="text-sm">{valid ? <>Paid out to members: <b>{peso(payout)}</b></> : "Carry-over must be between 0 and the cash on hand."}</p>}
          <Input aria-label={`Type CLOSE ${p.year} to confirm`} placeholder={`Type CLOSE ${p.year} to confirm`} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Button variant="destructive" disabled={!p.canClose || !valid || confirm !== `CLOSE ${p.year}` || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Saving…" : "Save record and close year"}
          </Button>
        </>
      )}
      {past.data?.map((y) => (
        <div key={y.year} className="flex items-center justify-between gap-3 border-t border-border pt-2 text-sm">
          <span><b>{y.year}</b> closed {formatDate(y.closed_on)}</span>
          <Button variant="outline" size="sm" onClick={() => void exportPast(y.year)}>Download Excel</Button>
        </div>
      ))}
    </section>
  );
}
