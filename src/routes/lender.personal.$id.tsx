import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getPersonalLoan, updatePersonalLoan, deletePersonalLoan,
  addPersonalPayment, updatePersonalPayment, deletePersonalPayment,
} from "@/lib/personal-loans.functions";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { peso, formatDate } from "@/lib/format";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/personal/$id")({
  head: () => pageMeta("Personal Loan Profile", "Manage an interest-free personal loan and its principal payments."),
  component: PersonalLoanProfile,
});

function PersonalLoanProfile() {
  const { id } = Route.useParams();
  const fn = useServerFn(getPersonalLoan);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["personalLoan", id], queryFn: () => fn({ data: { id } }) });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["personalLoan", id] });
    qc.invalidateQueries({ queryKey: ["personalLoans"] });
    qc.invalidateQueries({ queryKey: ["adminOverview"] });
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div className="text-sm text-destructive">Not found</div>;

  const l: any = data.loan;
  const payments = (l.personal_loan_payments ?? []).slice().sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
  const paid = payments.reduce((s: number, p: any) => s + Number(p.principal_paid || 0), 0);
  const balance = Math.max(0, Number(l.principal) - paid);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/lender/personal" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> All personal loans
        </Link>
      </div>

      <ProfileInfo loan={l} onChange={refresh} />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Loan Amount" value={peso(Number(l.principal))} />
        <Stat label="Total Paid" value={peso(paid)} />
        <Stat label="Balance" value={peso(balance)} tone={balance > 0 ? "negative" : undefined} />
        <Stat label="Status" value={String(l.status).replace("_", " ")} />
      </section>

      <Payments loanId={id} payments={payments} balance={balance} onChange={refresh} />
    </div>
  );
}

function ProfileInfo({ loan, onChange }: { loan: any; onChange: () => void }) {
  const updFn = useServerFn(updatePersonalLoan);
  const delFn = useServerFn(deletePersonalLoan);
  const [form, setForm] = useState({
    borrower_name: loan.borrower_name, relationship: loan.relationship ?? "",
    principal: Number(loan.principal), loan_date: loan.loan_date,
    status: loan.status, notes: loan.notes ?? "",
  });
  const save = useMutation({
    mutationFn: () => updFn({ data: { id: loan.id, ...form, relationship: form.relationship || null, notes: form.notes || null, principal: Number(form.principal) } as any }),
    onSuccess: () => { toast.success("Personal loan updated"); onChange(); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: loan.id } }),
    onSuccess: () => { toast.success("Personal loan deleted"); window.history.back(); },
  });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{loan.borrower_name}</h1>
        <span className="text-xs uppercase tracking-wide text-muted-foreground">Personal · {loan.status}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">No interest is applied to personal loans.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <F label="Borrower name"><Input value={form.borrower_name} onChange={(e) => setForm({ ...form, borrower_name: e.target.value })} /></F>
        <F label="Relationship"><Input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} /></F>
        <F label="Loan amount"><Input type="number" step="0.01" value={form.principal} onChange={(e) => setForm({ ...form, principal: Number(e.target.value) })} /></F>
        <F label="Loan date"><Input type="date" value={form.loan_date} onChange={(e) => setForm({ ...form, loan_date: e.target.value })} /></F>
        <F label="Status">
          <select className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="active">Active</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="restructured">Restructured</option>
          </select>
        </F>
        <F label="Notes" full><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></F>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="mr-1 h-4 w-4" /> Save</Button>
        <Confirm title="Delete this personal loan?" description="All linked payments will be deleted." onConfirm={() => del.mutate()}>
          <Button variant="destructive"><Trash2 className="mr-1 h-4 w-4" /> Delete</Button>
        </Confirm>
      </div>
    </section>
  );
}

function Payments({ loanId, payments, balance, onChange }: { loanId: string; payments: any[]; balance: number; onChange: () => void }) {
  const addFn = useServerFn(addPersonalPayment);
  const updFn = useServerFn(updatePersonalPayment);
  const delFn = useServerFn(deletePersonalPayment);
  const [pay, setPay] = useState({ date: new Date().toISOString().slice(0, 10), principal_paid: 0, notes: "" });
  const add = useMutation({
    mutationFn: () => addFn({ data: { personal_loan_id: loanId, date: pay.date, principal_paid: Number(pay.principal_paid), notes: pay.notes || null } }),
    onSuccess: () => { setPay({ ...pay, principal_paid: 0, notes: "" }); onChange(); toast.success("Payment recorded"); },
    onError: (e: any) => toast.error(e?.message ?? "Payment failed"),
  });

  let run = 0;
  const rows = payments.map((p: any) => { run += Number(p.principal_paid || 0); return { p, balAfter: Math.max(0, Number(p.principal_paid || 0) === 0 ? balance : 0) || (payments.length ? 0 : 0), running: run }; });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Payments</h2>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-3 grid gap-2 sm:grid-cols-[140px_160px_1fr_auto]">
        <Input type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} required />
        <Input type="number" step="0.01" min={0.01} placeholder="Principal payment" value={pay.principal_paid || ""} onChange={(e) => setPay({ ...pay, principal_paid: Number(e.target.value) })} required />
        <Input placeholder="Notes (optional)" value={pay.notes} onChange={(e) => setPay({ ...pay, notes: e.target.value })} />
        <Button type="submit" size="sm" disabled={add.isPending}><Plus className="mr-1 h-4 w-4" /> Pay</Button>
      </form>
      <p className="mt-1 text-xs text-muted-foreground">Personal loans do not accrue interest.</p>

      {payments.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-secondary/50"><tr>{["Date", "Principal Payment", "Notes", ""].map((h) => (
              <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
            ))}</tr></thead>
            <tbody>
              {rows.slice().reverse().map(({ p }: any) => (
                <PayRow key={p.id} row={p} updFn={updFn} delFn={delFn} onChange={onChange} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PayRow({ row, updFn, delFn, onChange }: any) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({ date: row.date, principal_paid: Number(row.principal_paid), notes: row.notes ?? "" });
  const upd = useMutation({
    mutationFn: () => updFn({ data: { id: row.id, ...v, notes: v.notes || null, principal_paid: Number(v.principal_paid) } }),
    onSuccess: () => { setEdit(false); onChange(); toast.success("Payment updated"); },
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: row.id } }),
    onSuccess: () => { onChange(); toast.success("Payment deleted"); },
  });
  if (edit) {
    return (
      <tr className="border-b border-border">
        <td className="px-3 py-2"><Input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></td>
        <td className="px-3 py-2"><Input type="number" step="0.01" value={v.principal_paid} onChange={(e) => setV({ ...v, principal_paid: Number(e.target.value) })} /></td>
        <td className="px-3 py-2"><Input value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></td>
        <td className="px-3 py-2 text-right"><Button size="sm" onClick={() => upd.mutate()} disabled={upd.isPending}>Save</Button>{" "}<Button size="sm" variant="ghost" onClick={() => setEdit(false)}>Cancel</Button></td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-3 py-2">{formatDate(row.date)}</td>
      <td className="px-3 py-2 tabular-nums">{peso(Number(row.principal_paid))}</td>
      <td className="px-3 py-2 text-muted-foreground">{row.notes ?? "—"}</td>
      <td className="px-3 py-2 text-right">
        <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Edit</Button>
        <Confirm title="Delete this payment?" description="This cannot be undone." onConfirm={() => del.mutate()}>
          <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
        </Confirm>
      </td>
    </tr>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "negative" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-lg font-semibold tabular-nums capitalize", tone === "negative" && "text-destructive")}>{value}</div>
    </div>
  );
}
function F({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={cn("block space-y-1", full && "sm:col-span-2")}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
function Confirm({ title, description, onConfirm, children }: { title: string; description: string; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
