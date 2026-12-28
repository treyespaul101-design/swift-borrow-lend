import { LoanBox, sortLoans } from "@/components/LoanBox";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminMember, updateMember, resetMemberPin, deleteMember } from "@/lib/members.functions";
import { addContribution, updateContribution, deleteContribution } from "@/lib/contributions.functions";
import { addLoan, updateLoan, deleteLoan, addLoanPayment, updateLoanPayment, deleteLoanPayment } from "@/lib/loans.functions";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { peso, formatDate, todayPH } from "@/lib/format";
import { ArrowLeft, KeyRound, Trash2, Plus, Save, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { cycleDateOptions, defaultCycleDate, isCycleDate } from "@/lib/contribution-dates";
import { computeLoanState, nextInterestDate } from "@/lib/loan-math";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";


import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/members/$id")({
  head: () => pageMeta("Member Profile", "Manage a member profile, contributions, loans, and payments."),
  component: MemberProfile,
});

function MemberProfile() {
  const { id } = Route.useParams();
  const fn = useServerFn(getAdminMember);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["adminMember", id],
    queryFn: () => fn({ data: { id } }),
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div className="text-sm text-destructive">Not found</div>;

  const m: any = data.member;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["adminMember", id] });
    qc.invalidateQueries({ queryKey: ["adminOverview"] });
    qc.invalidateQueries({ queryKey: ["members"] });
  };

  // ----- derived totals -----
  const contribs = data.contributions as any[];
  const loans = data.loans as any[];
  const referredOutsiders = ((data as any).referredOutsiders ?? []) as any[];
  const totalPaid = contribs.reduce((s, c) => s + Number(c.amount), 0);
  const expected = Number(m.starting_balance || 0);
  const balance = totalPaid - expected;
  const advance = balance > 0 ? balance : 0;
  const pending = balance < 0 ? -balance : 0;
  const principal = loans.reduce((s, l) => s + Number(l.principal), 0);
  const principalPaid = loans.reduce((s, l) => s + (l.loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.principal_paid || 0), 0), 0);
  const loanBalance = Math.max(0, principal - principalPaid);
  const interestPaid = loans.reduce((s, l) => s + (l.loan_payments ?? []).reduce((a: number, p: any) => a + Number(p.interest_paid || 0), 0), 0);
  const today = new Date();
  let interestDue = 0; let advanceInterest = 0; let creditBalance = 0;
  for (const l of loans) {
    const st = computeLoanState(l, l.loan_payments ?? [], today);
    interestDue += st.interestDue;
    advanceInterest += st.advanceInterest;
    creditBalance += st.creditBalance;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/lender/members" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" /> All members
        </Link>
      </div>

      <MemberInfoSection member={m} onChange={refresh} />
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-semibold">Private Member Access Code</h2>
        <p className="mt-2 break-all font-mono text-sm">{m.access_code}</p>
        <p className="mt-2 text-xs text-muted-foreground">Share only with this member. The visible member code is not a sign-in credential.</p>
        <Button className="mt-3" onClick={async () => {
          try { await navigator.clipboard.writeText(m.access_code); toast.success("Private access code copied"); }
          catch { toast.error("Could not copy the access code"); }
        }}><Copy className="mr-2 h-4 w-4" />Copy Private Code</Button>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Total Paid" value={peso(totalPaid)} tone="positive" />
        <SummaryCard label="Advance Balance" value={peso(advance)} tone="positive" />
        <SummaryCard label="Pending Balance" value={peso(pending)} tone={pending > 0 ? "negative" : undefined} />
        <SummaryCard label="Loan Balance" value={peso(loanBalance)} tone={loanBalance > 0 ? "negative" : undefined} />
        <SummaryCard label="Interest Paid" value={peso(interestPaid)} tone="positive" />
        <SummaryCard label="Interest Due" value={peso(interestDue)} tone={interestDue > 0 ? "negative" : undefined} />
        <SummaryCard label="Advance Interest" value={peso(advanceInterest)} tone={advanceInterest > 0 ? "positive" : undefined} />
        <SummaryCard label="Principal Overpayment Credit" value={peso(creditBalance)} tone={creditBalance > 0 ? "positive" : undefined} />
        <SummaryCard label="Active Loans" value={String(loans.filter((l) => l.status === "active").length)} />
      </section>

      <ContributionsSection memberId={id} rows={data.contributions} onChange={refresh} />
      <LoansSection memberId={id} loans={data.loans} onChange={refresh} />
      <ReferredOutsidersSection rows={referredOutsiders} />
    </div>
  );
}

function ReferredOutsidersSection({ rows }: { rows: any[] }) {
  if (!rows || rows.length === 0) return null;
  const today = new Date();
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Referred Outsider Borrowers</h2>
        <span className="text-xs uppercase tracking-wide text-muted-foreground">Admin only · {rows.length}</span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {rows.map((o) => {
          const loans = (o.outsider_loans ?? []) as any[];
          let bal = 0, intPaid = 0, intDue = 0; let nextDate: string | null = null; let activeStatus = "—";
          for (const l of loans) {
            const ps = l.outsider_loan_payments ?? [];
            const st = computeLoanState(l, ps, today);
            bal += st.remaining;
            intPaid += st.interestPaid;
            if (l.status !== "paid" && st.remaining > 0) {
              activeStatus = l.status;
              intDue += st.interestDue;
              const nd = nextInterestDate(l.loan_date, today);
              if (!nextDate || nd < nextDate) nextDate = nd;
            }
          }
          return (
            <div key={o.id} className="rounded-lg border border-border bg-background p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{o.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.contact ?? "—"} {o.relationship ? `· ${o.relationship}` : ""}
                  </div>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/lender/outsiders/$id" params={{ id: o.id }}>View</Link>
                </Button>
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-muted-foreground">Balance</dt><dd className={cn("tabular-nums", bal > 0 && "text-destructive font-medium")}>{peso(bal)}</dd></div>
                <div><dt className="text-muted-foreground">Int. Paid</dt><dd className="tabular-nums">{peso(intPaid)}</dd></div>
                <div><dt className="text-muted-foreground">Int. Due</dt><dd className={cn("tabular-nums", intDue > 0 && "text-destructive font-medium")}>{peso(intDue)}</dd></div>
              </dl>
              <div className="mt-2 text-xs text-muted-foreground">
                Status: <span className="capitalize text-foreground">{activeStatus}</span>
                {nextDate && <> · Next interest: <span className="text-foreground">{formatDate(nextDate)}</span></>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}


function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: "positive" | "negative" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-lg font-semibold tabular-nums",
        tone === "positive" && "text-success",
        tone === "negative" && "text-destructive",
      )}>{value}</div>
    </div>
  );
}

function MemberInfoSection({ member, onChange }: { member: any; onChange: () => void }) {
  const updateFn = useServerFn(updateMember);
  const resetFn = useServerFn(resetMemberPin);
  const delFn = useServerFn(deleteMember);
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: member.name,
    member_code: member.member_code,
    contact: member.contact ?? "",
    regular_amount: Number(member.regular_amount),
    starting_balance: Number(member.starting_balance),
    status: member.status as "active" | "inactive" | "completed" | "overdue",
    notes: member.notes ?? "",
  });

  const update = useMutation({
    mutationFn: () =>
      updateFn({
        data: {
          id: member.id,
          name: form.name,
          member_code: form.member_code,
          contact: form.contact || null,
          regular_amount: Number(form.regular_amount),
          starting_balance: Number(form.starting_balance),
          status: form.status,
          notes: form.notes || null,
        },
      }),
    onSuccess: () => { toast.success("Member profile updated"); onChange(); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
  });

  const reset = useMutation({
    mutationFn: () => resetFn({ data: { id: member.id } }),
    onSuccess: () => { toast.success("Private code regenerated to 0000"); onChange(); },
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: member.id } }),
    onSuccess: () => {
      toast.success("Member deleted");
      qc.invalidateQueries({ queryKey: ["members"] });
      window.history.back();
    },
  });

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(member.member_code);
      toast.success("Member code copied");
    } catch {
      toast.error("Copy failed");
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{member.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded bg-secondary px-2 py-0.5 font-mono text-foreground">{member.member_code}</span>
            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={copyCode}>
              <Copy className="mr-1 h-3 w-3" /> Copy Code
            </Button>
            <span className="capitalize">· {member.status}</span>
            <span>· Last login {member.last_login ? formatDate(member.last_login) : "—"}</span>
            <span>· Private access-code sign-in</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Member code"><Input value={form.member_code} onChange={(e) => setForm({ ...form, member_code: e.target.value.toUpperCase() })} /></Field>
        <Field label="Contact"><Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
        <Field label="Regular contribution"><Input type="number" step="0.01" value={form.regular_amount} onChange={(e) => setForm({ ...form, regular_amount: Number(e.target.value) })} /></Field>
        <Field label="Starting balance"><Input disabled type="number" step="0.01" value={form.starting_balance} onChange={(e) => setForm({ ...form, starting_balance: Number(e.target.value) })} /></Field>
        <Field label="Status">
          <select className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
        </Field>
        <Field label="Notes" full><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => update.mutate()} disabled={update.isPending}><Save className="mr-1 h-4 w-4" /> Save changes</Button>
        <Button variant="outline" onClick={() => reset.mutate()} disabled={reset.isPending}>
          <KeyRound className="mr-1 h-4 w-4" /> Regenerate Private Code
        </Button>
        <ConfirmDelete
          title="Delete this member?"
          description="This permanently removes the member and all of their contributions, loans, and payments."
          onConfirm={() => del.mutate()}
        >
          <Button variant="destructive"><Trash2 className="mr-1 h-4 w-4" /> Delete member</Button>
        </ConfirmDelete>
      </div>
      {(update.error || reset.error || del.error) && (
        <p className="mt-2 text-sm text-destructive">{((update.error || reset.error || del.error) as Error).message}</p>
      )}
    </section>
  );
}

function ContributionsSection({ memberId, rows, onChange }: { memberId: string; rows: any[]; onChange: () => void }) {
  const addFn = useServerFn(addContribution);
  const updFn = useServerFn(updateContribution);
  const delFn = useServerFn(deleteContribution);
  const [date, setDate] = useState(defaultCycleDate());
  const [amount, setAmount] = useState<number>(0);
  const [notes, setNotes] = useState("");
  const options = cycleDateOptions();

  const add = useMutation({
    mutationFn: () => addFn({ data: { member_id: memberId, date, amount: Number(amount), notes: notes || null } }),
    onSuccess: () => { setAmount(0); setNotes(""); onChange(); toast.success("Contribution added"); },
    onError: (e: any) => toast.error(e?.message ?? "Add failed"),
  });

  const [shown, setShown] = useState(false);
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" aria-expanded={shown} onClick={() => setShown((v) => !v)} className="min-h-11 flex-1 text-left">
          <span className="block text-lg font-semibold">{shown ? "▾" : "▸"} Contributions</span>
          <span className="text-sm text-muted-foreground">Total contributed: <span className="font-semibold text-foreground">{peso(total)}</span></span>
        </button>
        <Button size="sm" onClick={() => setShown(true)}><Plus className="mr-1 h-4 w-4" /> Add contribution</Button>
      </div>

      {shown && (<>
      <form
        onSubmit={(e) => { e.preventDefault(); add.mutate(); }}
        className="mt-4 grid gap-2 sm:grid-cols-[180px_140px_1fr_auto]"
      >
        <CycleDateSelect value={date} onChange={setDate} options={options} />
        <Input type="number" step="0.01" min={0.01} placeholder="Amount" value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} required />
        <Input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Button type="submit" disabled={add.isPending}><Plus className="mr-1 h-4 w-4" /> Add</Button>
      </form>
      <p className="mt-1 text-xs text-muted-foreground">Contributions are only on the 15th or end of each month.</p>
      {add.error && <p className="mt-1 text-sm text-destructive">{(add.error as Error).message}</p>}


      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-secondary/50">
            <tr>
              {["Date", "Amount", "Notes", ""].map((h) => (
                <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">No contributions yet.</td></tr>}
            {rows.map((r) => (
              <EditableContribRow key={r.id} row={r} updFn={updFn} delFn={delFn} onChange={onChange} />
            ))}
          </tbody>
        </table>
      </div>
      </>)}
    </section>
  );
}

function EditableContribRow({ row, updFn, delFn, onChange }: any) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({ date: row.date, amount: Number(row.amount), notes: row.notes ?? "" });
  const upd = useMutation({
    mutationFn: () => updFn({ data: { id: row.id, ...v, notes: v.notes || null, amount: Number(v.amount) } }),
    onSuccess: () => { setEdit(false); onChange(); toast.success("Contribution updated"); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: row.id } }),
    onSuccess: () => { onChange(); toast.success("Contribution deleted"); },
  });

  if (edit) {
    return (
      <tr className="border-b border-border">
        <td className="px-3 py-2"><CycleDateSelect value={isCycleDate(v.date) ? v.date : v.date} onChange={(d) => setV({ ...v, date: d })} options={cycleDateOptions()} allowExisting={v.date} /></td>

        <td className="px-3 py-2"><Input type="number" step="0.01" value={v.amount} onChange={(e) => setV({ ...v, amount: Number(e.target.value) })} /></td>
        <td className="px-3 py-2"><Input value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></td>
        <td className="px-3 py-2 text-right">
          <Button size="sm" onClick={() => upd.mutate()} disabled={upd.isPending}>Save</Button>{" "}
          <Button size="sm" variant="ghost" onClick={() => setEdit(false)}>Cancel</Button>
        </td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-3 py-2">{formatDate(row.date)}</td>
      <td className="px-3 py-2 tabular-nums">{peso(Number(row.amount))}</td>
      <td className="px-3 py-2 text-muted-foreground">{row.notes ?? "—"}</td>
      <td className="px-3 py-2 text-right">
        <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Edit</Button>
        <ConfirmDelete title="Delete this contribution?" description="This cannot be undone." onConfirm={() => del.mutate()}>
          <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
        </ConfirmDelete>
      </td>
    </tr>
  );
}

function defaultFundCycleEnd(loanDate: string) {
  const d = new Date(loanDate);
  return `${d.getFullYear()}-12-31`;
}

function LoansSection({ memberId, loans, onChange }: { memberId: string; loans: any[]; onChange: () => void }) {
  const addFn = useServerFn(addLoan);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const lent = loans.reduce((sum, l) => sum + Number(l.principal || 0), 0);
  const balance = loans.reduce((sum, l) => sum + computeLoanState(l, l.loan_payments ?? l.payments ?? []).remaining, 0);
  const today = todayPH();
  const [form, setForm] = useState({
    principal: 0,
    loan_date: today,
    fund_cycle_end: defaultFundCycleEnd(today),
    monthly_interest_rate: 0.05,
    status: "active" as "active" | "partially_paid" | "paid" | "overdue" | "restructured",
    notes: "",
  });
  const add = useMutation({
    mutationFn: () =>
      addFn({
        data: {
          member_id: memberId,
          principal: Number(form.principal),
          loan_date: form.loan_date,
          fund_cycle_end: form.fund_cycle_end || null,
          monthly_interest_rate: Number(form.monthly_interest_rate) || 0.05,
          status: form.status,
          notes: form.notes || null,
        },
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({ principal: 0, loan_date: today, fund_cycle_end: defaultFundCycleEnd(today), monthly_interest_rate: 0.05, status: "active", notes: "" });
      onChange();
      toast.success("Loan added");
    },
    onError: (e: any) => toast.error(e?.message ?? "Add failed"),
  });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" aria-expanded={shown} onClick={() => setShown((v) => !v)} className="min-h-11 flex-1 text-left">
          <span className="block text-lg font-semibold">{shown ? "▾" : "▸"} Loans</span>
          <span className="text-sm text-muted-foreground">Total loaned: <span className="font-semibold text-foreground">{peso(lent)}</span> · Balance: <span className="font-semibold text-foreground">{peso(balance)}</span></span>
        </button>
        <Button size="sm" onClick={() => { setOpen((v) => !v); setShown(true); }}>
          <Plus className="mr-1 h-4 w-4" /> {open ? "Close" : "Add loan"}
        </Button>
      </div>

      {shown && (<>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-3 grid gap-2 sm:grid-cols-3">
          <Field label="Loan amount">
            <Input type="number" step="0.01" min={0.01} value={form.principal || ""} onChange={(e) => setForm({ ...form, principal: Number(e.target.value) })} required />
          </Field>
          <Field label="Loan date">
            <Input type="date" value={form.loan_date} onChange={(e) => setForm({ ...form, loan_date: e.target.value, fund_cycle_end: defaultFundCycleEnd(e.target.value) })} required />
          </Field>
          <Field label="Fund cycle end">
            <Input type="date" value={form.fund_cycle_end} onChange={(e) => setForm({ ...form, fund_cycle_end: e.target.value })} />
          </Field>
          <Field label="Interest rate (monthly)">
            <Input type="number" step="0.001" value={form.monthly_interest_rate} onChange={(e) => setForm({ ...form, monthly_interest_rate: Number(e.target.value) })} />
          </Field>
          <Field label="Status">
            <select className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
              <option value="active">Active</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue at Year End</option>
              <option value="restructured">Restructured</option>
            </select>
          </Field>
          <Field label="Notes">
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={add.isPending}>Save loan</Button>
          </div>
        </form>
      )}
      {add.error && <p className="mt-1 text-sm text-destructive">{(add.error as Error).message}</p>}

      <div className="mt-4 space-y-4">
        {loans.length === 0 && <p className="text-sm text-muted-foreground">No loans on record.</p>}
        <div className="scroll-box space-y-3">
          {sortLoans<any>(loans).map((l) => <LoanBox key={l.id} loan={l} payments={l.loan_payments ?? l.payments}><LoanCard loan={l} onChange={onChange} /></LoanBox>)}
        </div>
      </div>
      </>)}
    </section>
  );
}

function LoanCard({ loan, onChange }: { loan: any; onChange: () => void }) {
  const updFn = useServerFn(updateLoan);
  const delFn = useServerFn(deleteLoan);
  const addPay = useServerFn(addLoanPayment);
  const updPay = useServerFn(updateLoanPayment);
  const delPay = useServerFn(deleteLoanPayment);

  const payments = (loan.loan_payments ?? []).slice().sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
  const today = new Date();
  const rate = Number(loan.monthly_interest_rate || 0.05);
  const state = computeLoanState(loan, payments, today);
  const principalPaid = state.principalPaid;
  const intPaid = state.interestPaid;
  const remaining = state.remaining;
  const interestDue = state.interestDue;
  const advanceInterestCredit = state.advanceInterest;
  const interestThisMonth = remaining * rate;
  const nextDate = nextInterestDate(loan.loan_date, today);


  const [showDetails, setShowDetails] = useState(false);
  const [details, setDetails] = useState({
    principal: Number(loan.principal),
    loan_date: loan.loan_date,
    fund_cycle_end: loan.fund_cycle_end ?? defaultFundCycleEnd(loan.loan_date),
    monthly_interest_rate: rate,
    notes: loan.notes ?? "",
  });
  const saveDetails = useMutation({
    mutationFn: () =>
      updFn({
        data: {
          id: loan.id,
          principal: Number(details.principal),
          loan_date: details.loan_date,
          fund_cycle_end: details.fund_cycle_end || null,
          monthly_interest_rate: Number(details.monthly_interest_rate),
          notes: details.notes || null,
        },
      }),
    onSuccess: () => { setShowDetails(false); onChange(); toast.success("Loan updated"); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
  });

  const [pay, setPay] = useState({ date: todayPH(), principal_paid: 0, interest_paid: 0, notes: "" });
  const addP = useMutation({
    mutationFn: () =>
      addPay({ data: { loan_id: loan.id, date: pay.date, principal_paid: Number(pay.principal_paid) || 0, interest_paid: Number(pay.interest_paid) || 0, notes: pay.notes || null } }),
    onSuccess: () => {
      setPay({ ...pay, principal_paid: 0, interest_paid: 0, notes: "" });
      onChange();
      toast.success("Payment recorded");
    },
    onError: (e: any) => toast.error(e?.message ?? "Payment failed"),
  });

  const status = useMutation({
    mutationFn: (s: string) => updFn({ data: { id: loan.id, status: s as any } }),
    onSuccess: () => { onChange(); toast.success("Loan status changed"); },
  });
  const del = useMutation({
    mutationFn: () => delFn({ data: { id: loan.id } }),
    onSuccess: () => { onChange(); toast.success("Loan deleted"); },
  });

  // Running balances for the history table, using the shared loan formula.
  let runP = 0;
  const historyRows = payments.map((p: any, i: number) => {
    const balBefore = Math.max(0, Number(loan.principal) - runP);
    runP += Number(p.principal_paid || 0);
    const balAfter = Math.max(0, Number(loan.principal) - runP);
    const intDueAfter = computeLoanState(loan, payments.slice(0, i + 1), p.date).interestDue;
    return { p, balBefore, balAfter, intDueAfter };
  });

  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-semibold">Loan · {peso(Number(loan.principal))}</div>
          <div className="text-xs text-muted-foreground">
            Released {formatDate(loan.loan_date)} · Cycle ends {loan.fund_cycle_end ? formatDate(loan.fund_cycle_end) : "—"} · {(rate * 100).toFixed(1)}% monthly
          </div>
          <div className="text-xs text-muted-foreground">
            Next interest date: <span className="font-medium text-foreground">{formatDate(nextDate)}</span>
          </div>
          {loan.notes && <div className="mt-1 text-xs italic text-muted-foreground">{loan.notes}</div>}
        </div>
        <div className="flex items-center gap-2">
          <select
            className="h-8 rounded-md border border-input bg-card px-2 text-sm"
            value={loan.status}
            onChange={(e) => status.mutate(e.target.value)}
          >
            <option value="active">Active</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue at Year End</option>
            <option value="restructured">Restructured</option>
          </select>
          <Button size="sm" variant="ghost" onClick={() => setShowDetails((v) => !v)}>{showDetails ? "Close" : "Edit"}</Button>
          <ConfirmDelete title="Delete this loan?" description="All linked payments will also be deleted." onConfirm={() => del.mutate()}>
            <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
          </ConfirmDelete>
        </div>
      </div>

      {showDetails && (
        <div className="mt-3 grid gap-2 rounded-md border border-border bg-card p-3 sm:grid-cols-3">
          <Field label="Loan amount">
            <Input type="number" step="0.01" value={details.principal} onChange={(e) => setDetails({ ...details, principal: Number(e.target.value) })} />
          </Field>
          <Field label="Loan date">
            <Input type="date" value={details.loan_date} onChange={(e) => setDetails({ ...details, loan_date: e.target.value })} />
          </Field>
          <Field label="Fund cycle end">
            <Input type="date" value={details.fund_cycle_end} onChange={(e) => setDetails({ ...details, fund_cycle_end: e.target.value })} />
          </Field>
          <Field label="Interest rate (monthly)">
            <Input type="number" step="0.001" value={details.monthly_interest_rate} onChange={(e) => setDetails({ ...details, monthly_interest_rate: Number(e.target.value) })} />
          </Field>
          <Field label="Notes" full>
            <Input value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} />
          </Field>
          <div className="sm:col-span-3">
            <Button size="sm" onClick={() => saveDetails.mutate()} disabled={saveDetails.isPending}>
              <Save className="mr-1 h-4 w-4" /> Save loan
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
        <Stat label="Remaining" value={peso(remaining)} tone={remaining > 0 ? "negative" : undefined} />
        <Stat label="Principal Paid" value={peso(principalPaid)} />
        <Stat label="Interest Paid" value={peso(intPaid)} />
        <Stat label="Interest Due Now" value={peso(interestDue)} tone={interestDue > 0 ? "negative" : undefined} />
        <Stat label="Interest This Month" value={peso(interestThisMonth)} />
      </div>
      {advanceInterestCredit > 0 && (
        <div className="mt-2 rounded-md bg-success/10 px-3 py-1.5 text-xs text-success">
          Advance Interest Credit: <span className="font-semibold">{peso(advanceInterestCredit)}</span> · will be used for the next interest cycle.
        </div>
      )}
      {state.creditBalance > 0 && (
        <div className="mt-2 rounded-md bg-success/10 px-3 py-1.5 text-xs text-success">
          Principal Overpayment Credit: <span className="font-semibold">{peso(state.creditBalance)}</span> · owed back to the borrower, settled manually.
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); addP.mutate(); }} className="mt-3 grid gap-2 sm:grid-cols-[140px_140px_140px_1fr_auto]">
        <Input type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} required />
        <Input type="number" step="0.01" min={0} placeholder="Principal Payment" value={pay.principal_paid || ""} onChange={(e) => setPay({ ...pay, principal_paid: Number(e.target.value) })} />
        <Input type="number" step="0.01" min={0} placeholder="Interest Payment" value={pay.interest_paid || ""} onChange={(e) => setPay({ ...pay, interest_paid: Number(e.target.value) })} />
        <Input placeholder="Notes (optional)" value={pay.notes} onChange={(e) => setPay({ ...pay, notes: e.target.value })} />
        <Button type="submit" size="sm" disabled={addP.isPending}><Plus className="mr-1 h-4 w-4" /> Pay</Button>
      </form>
      <p className="mt-1 text-xs text-muted-foreground">Principal reduces the loan balance. Extra interest becomes Advance Interest Credit.</p>
      {addP.error && <p className="mt-1 text-sm text-destructive">{(addP.error as Error).message}</p>}


      {payments.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/50">
              <tr>{["Date", "Amount", "→ Interest", "→ Principal", "Int. Due After", "Balance After", "Notes", ""].map((h) => (
                <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {historyRows.slice().reverse().map(({ p, balAfter, intDueAfter }: any) => (
                <EditablePaymentRow key={p.id} row={p} balAfter={balAfter} intDueAfter={intDueAfter} updFn={updPay} delFn={delPay} onChange={onChange} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EditablePaymentRow({ row, balAfter, intDueAfter, updFn, delFn, onChange }: any) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({
    date: row.date,
    principal_paid: Number(row.principal_paid),
    interest_paid: Number(row.interest_paid),
    notes: row.notes ?? "",
  });
  const upd = useMutation({
    mutationFn: () =>
      updFn({
        data: {
          id: row.id,
          date: v.date,
          principal_paid: Number(v.principal_paid),
          interest_paid: Number(v.interest_paid),
          notes: v.notes || null,
        },
      }),
    onSuccess: () => { setEdit(false); onChange(); toast.success("Payment updated"); },
    onError: (e: any) => toast.error(e?.message ?? "Update failed"),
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
        <td className="px-3 py-2 text-xs text-muted-foreground">—</td>
        <td className="px-3 py-2 text-xs text-muted-foreground">—</td>
        <td className="px-3 py-2"><Input value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></td>
        <td className="px-3 py-2 text-right">
          <Button size="sm" onClick={() => upd.mutate()} disabled={upd.isPending}>Save</Button>{" "}
          <Button size="sm" variant="ghost" onClick={() => setEdit(false)}>Cancel</Button>
        </td>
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
        <ConfirmDelete title="Delete this payment?" description="This cannot be undone." onConfirm={() => del.mutate()}>
          <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
        </ConfirmDelete>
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

function ConfirmDelete({ title, description, onConfirm, children }: { title: string; description: string; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CycleDateSelect({
  value, onChange, options, allowExisting,
}: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allowExisting?: string }) {
  const inList = options.some((o) => o.value === value);
  return (
    <select
      className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required
    >
      {!inList && allowExisting && (
        <option value={allowExisting}>{allowExisting} (existing)</option>
      )}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}


