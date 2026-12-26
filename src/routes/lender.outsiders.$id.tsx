import { regenerateOutsiderCode } from "@/lib/outsiders.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getOutsider, updateOutsider, deleteOutsider,
  addOutsiderLoan, updateOutsiderLoan, deleteOutsiderLoan,
  addOutsiderPayment, updateOutsiderPayment, deleteOutsiderPayment,
} from "@/lib/outsiders.functions";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { peso, formatDate } from "@/lib/format";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { computeLoanState } from "@/lib/loan-math";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/outsiders/$id")({
  head: () => pageMeta("Outsider Profile", "Manage an outsider borrower profile, loans, and payments."),
  component: OutsiderProfile,
});

function defaultFundCycleEnd(d: string) { return `${new Date(d).getFullYear()}-12-31`; }
function monthsElapsed(loanDate: string, today: Date) {
  const a = new Date(loanDate);
  let m = (today.getFullYear() - a.getFullYear()) * 12 + (today.getMonth() - a.getMonth());
  if (today.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}
function nextInterestDate(loanDate: string, today: Date) {
  const a = new Date(loanDate);
  const me = monthsElapsed(loanDate, today);
  const next = new Date(a); next.setMonth(a.getMonth() + me + 1);
  return next.toISOString().slice(0, 10);
}

function OutsiderProfile() {
  const { id } = Route.useParams();
  const fn = useServerFn(getOutsider);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["outsider", id], queryFn: () => fn({ data: { id } }) });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["outsider", id] });
    qc.invalidateQueries({ queryKey: ["outsiders"] });
    qc.invalidateQueries({ queryKey: ["adminOverview"] });
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div className="text-sm text-destructive">Not found</div>;

  const b: any = data.borrower;
  const loans: any[] = data.loans;
  const totals = loans.reduce(
    (acc, l) => {
      const ps = l.outsider_loan_payments ?? [];
      const pp = ps.reduce((s: number, p: any) => s + Number(p.principal_paid || 0), 0);
      const ip = ps.reduce((s: number, p: any) => s + Number(p.interest_paid || 0), 0);
      acc.principal += Number(l.principal);
      acc.principalPaid += pp;
      acc.intPaid += ip;
      acc.credit += computeLoanState(l, ps, new Date()).creditBalance;
      return acc;
    },
    { principal: 0, principalPaid: 0, intPaid: 0, credit: 0 },
  );
  const balance = Math.max(0, totals.principal - totals.principalPaid);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/lender/outsiders" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> All outsider borrowers
        </Link>
      </div>

      <OutsiderInfo borrower={b} onChange={refresh} />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Summary label="Loan Principal" value={peso(totals.principal)} />
        <Summary label="Balance" value={peso(balance)} tone={balance > 0 ? "negative" : undefined} />
        <Summary label="Interest Collected" value={peso(totals.intPaid)} />
        <Summary label="Principal Overpayment Credit" value={peso(totals.credit)} />
        <Summary label="Active Loans" value={String(loans.filter((l) => l.status !== "paid").length)} />
      </section>

      <OutsiderLoans outsiderId={id} loans={loans} onChange={refresh} />
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone?: "negative" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-lg font-semibold tabular-nums", tone === "negative" && "text-destructive")}>{value}</div>
    </div>
  );
}

function OutsiderInfo({ borrower, onChange }: { borrower: any; onChange: () => void }) {
  const updFn = useServerFn(updateOutsider);
  const delFn = useServerFn(deleteOutsider);
  const [form, setForm] = useState({
    name: borrower.name,
    contact: borrower.contact ?? "",
    address: borrower.address ?? "",
    email: borrower.email ?? "",
    referred_by_name: borrower.referred_by_name ?? "",
    relationship: borrower.relationship ?? "",
    status: borrower.status,
    notes: borrower.notes ?? "",
  });
  const save = useMutation({
    mutationFn: () => updFn({ data: { id: borrower.id, ...form, contact: form.contact || null, address: form.address || null, email: form.email || null, referred_by_name: form.referred_by_name || null, relationship: form.relationship || null, notes: form.notes || null } as any }),
    onSuccess: () => { toast.success("Profile updated"); onChange(); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: borrower.id } }),
    onSuccess: () => { toast.success("Outsider deleted"); window.history.back(); },
  });
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{borrower.name}</h1>
        <NewAccessCode id={borrower.id} />
        <span className="text-xs uppercase tracking-wide text-muted-foreground">Outsider · {borrower.status}</span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Contact"><Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
        <Field label="Address" full><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <Field label="Email / Messenger"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Referred by / Guarantor"><Input value={form.referred_by_name} onChange={(e) => setForm({ ...form, referred_by_name: e.target.value })} /></Field>
        <Field label="Relationship"><Input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} /></Field>
        <Field label="Status">
          <select className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
            <option value="active">Active</option><option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Notes" full><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="mr-1 h-4 w-4" /> Save profile</Button>
        <Confirm title="Delete this outsider?" description="All linked loans and payments will be deleted." onConfirm={() => del.mutate()}>
          <Button variant="destructive"><Trash2 className="mr-1 h-4 w-4" /> Delete</Button>
        </Confirm>
      </div>
    </section>
  );
}

function OutsiderLoans({ outsiderId, loans, onChange }: { outsiderId: string; loans: any[]; onChange: () => void }) {
  const addFn = useServerFn(addOutsiderLoan);
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    principal: 0, loan_date: today, fund_cycle_end: defaultFundCycleEnd(today),
    monthly_interest_rate: 0.05, status: "active" as const, notes: "",
  });
  const add = useMutation({
    mutationFn: () => addFn({
      data: {
        outsider_id: outsiderId,
        principal: Number(form.principal),
        loan_date: form.loan_date,
        fund_cycle_end: form.fund_cycle_end || null,
        monthly_interest_rate: Number(form.monthly_interest_rate) || 0.05,
        status: form.status,
        notes: form.notes || null,
      },
    }),
    onSuccess: () => { setOpen(false); setForm({ principal: 0, loan_date: today, fund_cycle_end: defaultFundCycleEnd(today), monthly_interest_rate: 0.05, status: "active", notes: "" }); onChange(); toast.success("Loan added"); },
    onError: (e: any) => toast.error(e?.message ?? "Add failed"),
  });
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Loans</h2>
        <Button size="sm" onClick={() => setOpen((v) => !v)}><Plus className="mr-1 h-4 w-4" /> {open ? "Close" : "Add loan"}</Button>
      </div>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-3 grid gap-2 sm:grid-cols-3">
          <Field label="Loan amount"><Input type="number" step="0.01" min={0.01} value={form.principal || ""} onChange={(e) => setForm({ ...form, principal: Number(e.target.value) })} required /></Field>
          <Field label="Loan date"><Input type="date" value={form.loan_date} onChange={(e) => setForm({ ...form, loan_date: e.target.value, fund_cycle_end: defaultFundCycleEnd(e.target.value) })} required /></Field>
          <Field label="Fund cycle end"><Input type="date" value={form.fund_cycle_end} onChange={(e) => setForm({ ...form, fund_cycle_end: e.target.value })} /></Field>
          <Field label="Interest rate (monthly)"><Input type="number" step="0.001" value={form.monthly_interest_rate} onChange={(e) => setForm({ ...form, monthly_interest_rate: Number(e.target.value) })} /></Field>
          <Field label="Notes" full><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="sm:col-span-3"><Button type="submit" disabled={add.isPending}>Save loan</Button></div>
        </form>
      )}
      <div className="mt-4 space-y-4">
        {loans.length === 0 && <p className="text-sm text-muted-foreground">No loans on record.</p>}
        {loans.map((l) => <OutsiderLoanCard key={l.id} loan={l} onChange={onChange} />)}
      </div>
    </section>
  );
}

function OutsiderLoanCard({ loan, onChange }: { loan: any; onChange: () => void }) {
  const updFn = useServerFn(updateOutsiderLoan);
  const delFn = useServerFn(deleteOutsiderLoan);
  const addPay = useServerFn(addOutsiderPayment);
  const updPay = useServerFn(updateOutsiderPayment);
  const delPay = useServerFn(deleteOutsiderPayment);

  const payments = (loan.outsider_loan_payments ?? []).slice().sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
  const pPaid = payments.reduce((s: number, p: any) => s + Number(p.principal_paid || 0), 0);
  const iPaid = payments.reduce((s: number, p: any) => s + Number(p.interest_paid || 0), 0);
  const remaining = Math.max(0, Number(loan.principal) - pPaid);
  const today = new Date();
  const rate = Number(loan.monthly_interest_rate || 0.05);
  const me = monthsElapsed(loan.loan_date, today);
  const interestDue = Math.max(0, me * remaining * rate - iPaid);
  const interestThisMonth = remaining * rate;
  const nextDate = nextInterestDate(loan.loan_date, today);
  const creditBalance = computeLoanState(loan, payments, today).creditBalance;

  const [pay, setPay] = useState({ date: new Date().toISOString().slice(0, 10), principal_paid: 0, interest_paid: 0, notes: "" });
  const addP = useMutation({
    mutationFn: () => addPay({ data: { outsider_loan_id: loan.id, date: pay.date, principal_paid: Number(pay.principal_paid) || 0, interest_paid: Number(pay.interest_paid) || 0, notes: pay.notes || null } }),
    onSuccess: () => { setPay({ ...pay, principal_paid: 0, interest_paid: 0, notes: "" }); onChange(); toast.success("Payment recorded"); },
    onError: (e: any) => toast.error(e?.message ?? "Payment failed"),
  });
  const status = useMutation({
    mutationFn: (s: string) => updFn({ data: { id: loan.id, status: s as any } }),
    onSuccess: () => { onChange(); toast.success("Status changed"); },
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: loan.id } }),
    onSuccess: () => { onChange(); toast.success("Loan deleted"); },
  });

  let runP = 0, runI = 0;
  const rows = payments.map((p: any) => {
    const intBefore = Math.max(0, monthsElapsed(loan.loan_date, new Date(p.date)) * (Number(loan.principal) - runP) * rate - runI);
    runP += Number(p.principal_paid || 0); runI += Number(p.interest_paid || 0);
    const balAfter = Number(loan.principal) - runP;
    const intDueAfter = Math.max(0, intBefore - Number(p.interest_paid || 0));
    return { p, balAfter, intDueAfter };
  });

  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-semibold">Loan · {peso(Number(loan.principal))}</div>
          <div className="text-xs text-muted-foreground">Released {formatDate(loan.loan_date)} · Cycle ends {loan.fund_cycle_end ? formatDate(loan.fund_cycle_end) : "—"} · {(rate * 100).toFixed(1)}% monthly</div>
          <div className="text-xs text-muted-foreground">Next interest date: <span className="font-medium text-foreground">{formatDate(nextDate)}</span></div>
          {loan.notes && <div className="mt-1 text-xs italic text-muted-foreground">{loan.notes}</div>}
        </div>
        <div className="flex items-center gap-2">
          <select className="h-8 rounded-md border border-input bg-card px-2 text-sm" value={loan.status} onChange={(e) => status.mutate(e.target.value)}>
            <option value="active">Active</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue at Year End</option>
            <option value="restructured">Restructured</option>
          </select>
          <Confirm title="Delete this loan?" description="All linked payments will also be deleted." onConfirm={() => del.mutate()}>
            <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
          </Confirm>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
        <Stat label="Remaining" value={peso(remaining)} tone={remaining > 0 ? "negative" : undefined} />
        <Stat label="Principal Paid" value={peso(pPaid)} />
        <Stat label="Interest Paid" value={peso(iPaid)} />
        <Stat label="Interest Due Now" value={peso(interestDue)} tone={interestDue > 0 ? "negative" : undefined} />
        <Stat label="Interest This Month" value={peso(interestThisMonth)} />
      </div>
      {creditBalance > 0 && (
        <div className="mt-2 rounded-md bg-success/10 px-3 py-1.5 text-xs text-success">
          Principal Overpayment Credit: <span className="font-semibold">{peso(creditBalance)}</span> · owed back to the borrower, settled manually.
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); addP.mutate(); }} className="mt-3 grid gap-2 sm:grid-cols-[140px_150px_150px_1fr_auto]">
        <Input type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} required />
        <Input type="number" step="0.01" min={0} placeholder="Principal" value={pay.principal_paid || ""} onChange={(e) => setPay({ ...pay, principal_paid: Number(e.target.value) })} />
        <Input type="number" step="0.01" min={0} placeholder="Interest" value={pay.interest_paid || ""} onChange={(e) => setPay({ ...pay, interest_paid: Number(e.target.value) })} />
        <Input placeholder="Notes (optional)" value={pay.notes} onChange={(e) => setPay({ ...pay, notes: e.target.value })} />
        <Button type="submit" size="sm" disabled={addP.isPending}><Plus className="mr-1 h-4 w-4" /> Pay</Button>
      </form>
      <p className="mt-1 text-xs text-muted-foreground">Enter principal and/or interest for this payment.</p>


      {payments.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/50">
              <tr>{["Date", "Amount", "→ Interest", "→ Principal", "Int. Due After", "Balance After", "Notes", ""].map((h) => (
                <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {rows.slice().reverse().map(({ p, balAfter, intDueAfter }: any) => (
                <PayRow key={p.id} row={p} balAfter={balAfter} intDueAfter={intDueAfter} updFn={updPay} delFn={delPay} onChange={onChange} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PayRow({ row, balAfter, intDueAfter, updFn, delFn, onChange }: any) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({ date: row.date, principal_paid: Number(row.principal_paid), interest_paid: Number(row.interest_paid), notes: row.notes ?? "" });
  const upd = useMutation({
    mutationFn: () => updFn({ data: { id: row.id, ...v, notes: v.notes || null, principal_paid: Number(v.principal_paid), interest_paid: Number(v.interest_paid) } }),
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
        <td className="px-3 py-2 text-xs text-muted-foreground">{peso(v.principal_paid + v.interest_paid)}</td>
        <td className="px-3 py-2"><Input type="number" step="0.01" value={v.interest_paid} onChange={(e) => setV({ ...v, interest_paid: Number(e.target.value) })} /></td>
        <td className="px-3 py-2"><Input type="number" step="0.01" value={v.principal_paid} onChange={(e) => setV({ ...v, principal_paid: Number(e.target.value) })} /></td>
        <td className="px-3 py-2">—</td><td className="px-3 py-2">—</td>
        <td className="px-3 py-2"><Input value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></td>
        <td className="px-3 py-2 text-right"><Button size="sm" onClick={() => upd.mutate()} disabled={upd.isPending}>Save</Button>{" "}<Button size="sm" variant="ghost" onClick={() => setEdit(false)}>Cancel</Button></td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-3 py-2">{formatDate(row.date)}</td>
      <td className="px-3 py-2 tabular-nums">{peso(Number(row.principal_paid) + Number(row.interest_paid))}</td>
      <td className="px-3 py-2 tabular-nums">{peso(Number(row.interest_paid))}</td>
      <td className="px-3 py-2 tabular-nums">{peso(Number(row.principal_paid))}</td>
      <td className="px-3 py-2 tabular-nums">{peso(intDueAfter)}</td>
      <td className="px-3 py-2 tabular-nums">{peso(balAfter)}</td>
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
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("font-semibold tabular-nums", tone === "negative" && "text-destructive")}>{value}</div>
    </div>
  );
}
function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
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

function NewAccessCode({ id }: { id: string }) {
  const regenerate = useServerFn(regenerateOutsiderCode);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="my-2 space-y-1 text-sm">
      <button
        type="button"
        disabled={busy}
        className="h-11 rounded-md border border-border px-4 font-medium"
        onClick={async () => {
          if (!window.confirm("Create a new access code? The old code stops working.")) return;
          setBusy(true);
          try { setCode((await regenerate({ data: { id } })).access_code); }
          catch (e) { window.alert((e as Error).message); }
          finally { setBusy(false); }
        }}
      >
        New access code
      </button>
      {code && <p>Send this privately: <b className="select-all font-mono">{code}</b></p>}
    </div>
  );
}
