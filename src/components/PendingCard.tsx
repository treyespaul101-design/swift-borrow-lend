import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setStartDate } from "@/lib/year-close.functions";
import { peso, formatDate } from "@/lib/format";

type Row = { id: string; name: string; expected: number; paid: number; pending: number };

export function PendingCard({ start, rows }: { start: string; rows: Row[] }) {
  const save = useServerFn(setStartDate);
  const client = useQueryClient();
  const [date, setDate] = useState("");
  const mut = useMutation({
    mutationFn: () => save({ data: { date } }),
    onSuccess: async () => { setDate(""); await client.invalidateQueries(); toast.success("Start date saved"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const owing = rows.filter((r) => r.pending > 0);

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-5">
      <h2 className="font-semibold">Pending contributions</h2>
      <p className="text-sm text-muted-foreground">
        {start
          ? `Since ${formatDate(start)}: each active member’s regular amount for every 15th and month end up to today, less what they paid.`
          : "Enter the contribution start date to see who still owes."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Input aria-label="Contribution start date" type="date" className="max-w-52" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button disabled={!date || mut.isPending} onClick={() => mut.mutate()}>{start ? "Change start date" : "Save start date"}</Button>
      </div>
      {start && (
        <>
          <p className="text-2xl font-semibold">{peso(owing.reduce((s, r) => s + r.pending, 0))}</p>
          {owing.length === 0 && <p className="text-sm">No pending contributions.</p>}
          <div className="scroll-box space-y-2">
          {owing.map((r) => (
            <p key={r.id} className="flex justify-between gap-3 border-t border-border pt-2 text-sm">
              <span>{r.name} · paid {peso(r.paid)} of {peso(r.expected)}</span>
              <b>{peso(r.pending)}</b>
            </p>
          ))}
          </div>
        </>
      )}
    </section>
  );
}
