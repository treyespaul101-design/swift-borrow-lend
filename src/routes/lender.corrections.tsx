import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { getCorrectionEntries, correctFinancialEntry } from "@/lib/corrections.functions";
import { financialTables, type FinancialTable } from "@/lib/financial-reads";
import { pageMeta } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/lender/corrections")({
  head: () => pageMeta("Safe Corrections", "Correct financial entries without removing their original history."),
  component: CorrectionsPage,
});

const titles: Record<FinancialTable, string> = {
  contributions: "Contributions", loans: "Member loans", loan_payments: "Member payments",
  outsider_loans: "Outsider loans", outsider_loan_payments: "Outsider payments",
  personal_loans: "Personal loans", personal_loan_payments: "Personal payments",
};
const text = (value: unknown) => value == null ? "" : String(value);
function CorrectionsPage() {
  const [table, setTable] = useState<FinancialTable>("contributions");
  const [id, setId] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const read = useServerFn(getCorrectionEntries);
  const save = useServerFn(correctFinancialEntry);
  const entries = useQuery({ queryKey: ["correctionEntries", table], queryFn: () => read({ data: { table } }) });
  const history = entries.data?.history ?? [];
  const voids = new Set(history.map(row => text(row["original_id"])));
  const available = (entries.data?.rows ?? []).filter(row => !voids.has(text(row["id"])));
  const original = available.find(row => row["id"] === id);
  const fields = table === "contributions" ? ["date", "amount", "notes"] : table.endsWith("payments")
    ? ["date", "principal_paid", ...(table === "personal_loan_payments" ? [] : ["interest_paid"]), "notes"]
    : ["loan_date", "principal", "notes"];
  const patch = Object.fromEntries(fields.map(field => [field, field === "notes" ? draft[field] || null : field.includes("date") ? draft[field] : Number(draft[field])]));
  const changed = original && fields.some(field => text(original[field]) !== text(patch[field]));
  const mutation = useMutation({ mutationFn: () => save({ data: { table, id, reason, patch } }),
    onSuccess: async () => { setConfirm(false); setId(""); setReason(""); await client.invalidateQueries(); },
  });
  return <div className="mx-auto max-w-4xl space-y-6">
    <div><h1 className="text-2xl font-semibold">Safe Corrections</h1>
      <p className="mt-2 text-sm text-muted-foreground">The original is kept permanently. Only the replacement counts in balances, totals, reports and exports. Rates and names cannot be changed here.</p></div>
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <Label htmlFor="entry-type">Entry type</Label>
      <Select value={table} onValueChange={value => { setTable(value as FinancialTable); setId(""); setDraft({}); mutation.reset(); }}>
        <SelectTrigger id="entry-type" className="min-h-11"><SelectValue /></SelectTrigger>
        <SelectContent>{financialTables.map(value => <SelectItem key={value} value={value}>{titles[value]}</SelectItem>)}</SelectContent>
      </Select>
      {entries.isPending && <p role="status">Loading entries…</p>}
      {entries.error && <p role="alert" className="text-destructive">{entries.error.message}</p>}
      {!entries.isPending && !entries.error && !available.length && <p>No entries to correct.</p>}
      {!!available.length && <><Label htmlFor="original-entry">Original entry</Label>
        <Select value={id} onValueChange={value => { setId(value); const row = available.find(item => item["id"] === value); setDraft(Object.fromEntries(fields.map(field => [field, text(row?.[field])]))); mutation.reset(); }}>
          <SelectTrigger id="original-entry" className="min-h-11"><SelectValue placeholder="Choose the wrong entry" /></SelectTrigger>
          <SelectContent>{available.map(row => <SelectItem value={text(row["id"])} key={text(row["id"])}>
            {text(row["date"] ?? row["loan_date"])} · ₱{text(row["amount"] ?? row["principal"] ?? Number(row["principal_paid"] ?? 0) + Number(row["interest_paid"] ?? 0))} · {text(row["notes"] ?? row["borrower_name"])} · {text(row["id"]).slice(0, 8)}
          </SelectItem>)}</SelectContent>
        </Select></>}
      {original && <form className="space-y-4" onSubmit={event => { event.preventDefault(); setConfirm(true); }}>
        <p className="break-all text-xs text-muted-foreground">Original ID: {id}</p>
        {fields.map(field => <div key={field} className="space-y-1"><Label htmlFor={`correction-${field}`}>{field.replaceAll("_", " ")}</Label>
          <Input id={`correction-${field}`} className="min-h-11" required={field !== "notes"} type={field === "notes" ? "text" : field.includes("date") ? "date" : "number"} min={field === "amount" || field === "principal" ? "0.01" : "0"} step="0.01" value={draft[field] ?? ""} onChange={event => setDraft({ ...draft, [field]: event.target.value })} />
          <p className="break-words text-xs text-muted-foreground">Original: {text(original[field]) || "—"}</p></div>)}
        <Label htmlFor="correction-reason">Reason for correction</Label>
        <Input id="correction-reason" className="min-h-11" required minLength={3} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />
        {!table.endsWith("payments") && table !== "contributions" && <p className="text-sm text-muted-foreground">Existing payments will be carried to the replacement loan. Their original history remains intact.</p>}
        <Button className="min-h-11 w-full sm:w-auto" disabled={!changed || reason.trim().length < 3 || mutation.isPending}>Preview correction</Button>
      </form>}
      {mutation.isSuccess && <p role="status">Correction saved. All affected balances have been refreshed.</p>}
    </section>
    <section className="space-y-3"><h2 className="text-lg font-semibold">Correction history</h2>
      {!history.length && <p className="text-sm text-muted-foreground">No corrections recorded for this entry type.</p>}
      {history.map(row => <div key={text(row["id"])} className="space-y-1 rounded-xl border bg-card p-4 text-sm">
        <p className="break-words font-medium">{text(row["reason"])}</p>
        <p>{text(row["admin_username"])} · {text(row["corrected_at"])}</p>
        <p className="break-all text-xs text-muted-foreground">Voided: {text(row["original_id"])}<br />Replacement: {text(row["replacement_id"])}</p>
      </div>)}
    </section>
    <AlertDialog open={confirm} onOpenChange={value => { if (!mutation.isPending) setConfirm(value); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Void original and save replacement?</AlertDialogTitle>
        <AlertDialogDescription>Both entries and this reason will be kept permanently: {reason}. Only the replacement will count. This cannot be saved twice for the same original.</AlertDialogDescription></AlertDialogHeader>
      <div className="space-y-1 text-sm">{fields.map(field => <p key={field} className="break-words">{field.replaceAll("_", " ")}: {text(original?.[field]) || "—"} → {text(patch[field]) || "—"}</p>)}</div>
      {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      <AlertDialogFooter><AlertDialogCancel className="min-h-11" disabled={mutation.isPending}>Cancel</AlertDialogCancel>
        <AlertDialogAction className="min-h-11" disabled={mutation.isPending} onClick={event => { event.preventDefault(); mutation.mutate(); }}>{mutation.isPending ? "Saving…" : "Confirm correction"}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </div>;
}