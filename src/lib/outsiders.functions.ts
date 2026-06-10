import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() { return "admin"; }
async function log(admin: string, action: string, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: null, notes });
}

function monthsElapsed(loanDate: string, payDate: string) {
  const a = new Date(loanDate); const b = new Date(payDate);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}
function defaultFundCycleEnd(loanDate: string) {
  const d = new Date(loanDate); return `${d.getFullYear()}-12-31`;
}
const STATUS = ["active", "partially_paid", "paid", "overdue", "restructured"] as const;
const OUTSIDER_STATUS = ["active", "inactive"] as const;

const borrowerInput = z.object({
  name: z.string().trim().min(1).max(120),
  contact: z.string().trim().max(60).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  email: z.string().trim().max(120).optional().nullable(),
  referred_by_name: z.string().trim().max(120).optional().nullable(),
  referred_by_member_id: z.string().uuid().optional().nullable(),
  relationship: z.string().trim().max(120).optional().nullable(),
  status: z.enum(OUTSIDER_STATUS).default("active"),
  notes: z.string().max(1000).optional().nullable(),
});

export const listOutsiders = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: borrowers }, { data: loans }, { data: pays }] = await Promise.all([
    supabaseAdmin.from("outsider_borrowers").select("*").order("name"),
    supabaseAdmin.from("outsider_loans").select("*"),
    supabaseAdmin.from("outsider_loan_payments").select("*"),
  ]);
  const loansByB = new Map<string, any[]>();
  for (const l of loans ?? []) {
    const arr = loansByB.get(l.outsider_id) ?? [];
    arr.push(l); loansByB.set(l.outsider_id, arr);
  }
  const paysByLoan = new Map<string, any[]>();
  for (const p of pays ?? []) {
    const arr = paysByLoan.get(p.outsider_loan_id) ?? [];
    arr.push(p); paysByLoan.set(p.outsider_loan_id, arr);
  }
  return (borrowers ?? []).map((b: any) => {
    const myLoans = loansByB.get(b.id) ?? [];
    let principal = 0, principalPaid = 0, intPaid = 0;
    for (const l of myLoans) {
      principal += Number(l.principal);
      const ps = paysByLoan.get(l.id) ?? [];
      for (const p of ps) {
        principalPaid += Number(p.principal_paid || 0);
        intPaid += Number(p.interest_paid || 0);
      }
    }
    return {
      ...b,
      _principal: principal,
      _balance: Math.max(0, principal - principalPaid),
      _interestPaid: intPaid,
      _loanCount: myLoans.length,
    };
  });
});

export const getOutsider = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: borrower }, { data: loans }] = await Promise.all([
      supabaseAdmin.from("outsider_borrowers").select("*").eq("id", data.id).maybeSingle(),
      supabaseAdmin.from("outsider_loans").select("*, outsider_loan_payments(*)").eq("outsider_id", data.id).order("loan_date", { ascending: false }),
    ]);
    if (!borrower) throw new Error("Outsider not found");
    return { borrower, loans: loans ?? [] };
  });

export const addOutsider = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => borrowerInput.parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("outsider_borrowers").insert(data as any).select().single();
    if (error) throw new Error(error.message);
    await log(admin, "Added outsider borrower", `${data.name}`);
    return row;
  });

export const updateOutsider = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => borrowerInput.partial().extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("outsider_borrowers").update(patch as any).eq("id", id);
    if (error) throw new Error(error.message);
    await log(admin, "Updated outsider borrower", id);
    return { ok: true };
  });

export const deleteOutsider = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("outsider_borrowers").delete().eq("id", data.id);
    await log(admin, "Deleted outsider borrower", data.id);
    return { ok: true };
  });

// ----- outsider loans -----
export const addOutsiderLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      outsider_id: z.string().uuid(),
      principal: z.number().positive(),
      loan_date: z.string().min(8).max(20),
      fund_cycle_end: z.string().min(8).max(20).optional().nullable(),
      monthly_interest_rate: z.number().min(0).max(1).default(0.05),
      status: z.enum(STATUS).default("active"),
      notes: z.string().max(1000).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = { ...data, fund_cycle_end: data.fund_cycle_end || defaultFundCycleEnd(data.loan_date), notes: data.notes ?? null };
    const { data: row, error } = await supabaseAdmin.from("outsider_loans").insert(payload as any).select().single();
    if (error) throw new Error(error.message);
    await log(admin, "Added outsider loan", `${data.outsider_id} ${data.principal}`);
    return row;
  });

export const updateOutsiderLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      principal: z.number().positive().optional(),
      loan_date: z.string().min(8).max(20).optional(),
      fund_cycle_end: z.string().min(8).max(20).optional().nullable(),
      monthly_interest_rate: z.number().min(0).max(1).optional(),
      status: z.enum(STATUS).optional(),
      notes: z.string().max(1000).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("outsider_loans").update(patch as any).eq("id", id);
    if (error) throw new Error(error.message);
    await log(admin, "Updated outsider loan", id);
    return { ok: true };
  });

export const deleteOutsiderLoan = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("outsider_loans").delete().eq("id", data.id);
    await log(admin, "Deleted outsider loan", data.id);
    return { ok: true };
  });

async function refreshOutsiderLoanStatus(supabaseAdmin: any, loanId: string) {
  const { data: loan } = await supabaseAdmin.from("outsider_loans").select("principal, status").eq("id", loanId).single();
  if (!loan) return;
  const { data: pays } = await supabaseAdmin.from("outsider_loan_payments").select("principal_paid").eq("outsider_loan_id", loanId);
  const paid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
  const principal = Number(loan.principal);
  let status = loan.status as string;
  if (paid >= principal) status = "paid";
  else if (paid > 0) status = "partially_paid";
  else if (status === "paid" || status === "partially_paid") status = "active";
  await supabaseAdmin.from("outsider_loans").update({ status }).eq("id", loanId);
}

export const addOutsiderPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      outsider_loan_id: z.string().uuid(),
      date: z.string().min(8).max(20),
      amount: z.number().positive(),
      notes: z.string().max(500).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: loan } = await supabaseAdmin
      .from("outsider_loans")
      .select("principal, loan_date, monthly_interest_rate")
      .eq("id", data.outsider_loan_id).single();
    if (!loan) throw new Error("Loan not found");
    const { data: pays } = await supabaseAdmin
      .from("outsider_loan_payments")
      .select("principal_paid, interest_paid")
      .eq("outsider_loan_id", data.outsider_loan_id);
    const principalPaid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
    const intPaid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
    const remaining = Math.max(0, Number(loan.principal) - principalPaid);
    const rate = Number(loan.monthly_interest_rate || 0.05);
    const months = monthsElapsed(loan.loan_date, data.date);
    const interestDue = Math.max(0, months * remaining * rate - intPaid);
    const toInterest = Math.min(data.amount, interestDue);
    const toPrincipal = Math.min(data.amount - toInterest, remaining);
    const { error } = await supabaseAdmin.from("outsider_loan_payments").insert({
      outsider_loan_id: data.outsider_loan_id, date: data.date,
      principal_paid: toPrincipal, interest_paid: toInterest, notes: data.notes ?? null,
    });
    if (error) throw new Error(error.message);
    await refreshOutsiderLoanStatus(supabaseAdmin, data.outsider_loan_id);
    await log(admin, "Added outsider payment", `amt=${data.amount}`);
    return { ok: true, applied_to_interest: toInterest, applied_to_principal: toPrincipal };
  });

export const updateOutsiderPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      date: z.string().min(8).max(20).optional(),
      principal_paid: z.number().min(0).optional(),
      interest_paid: z.number().min(0).optional(),
      notes: z.string().max(500).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("outsider_loan_payments").update(patch as any).eq("id", id)
      .select("outsider_loan_id").single();
    if (error) throw new Error(error.message);
    await refreshOutsiderLoanStatus(supabaseAdmin, (row as any).outsider_loan_id);
    await log(admin, "Edited outsider payment", id);
    return { ok: true };
  });

export const deleteOutsiderPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("outsider_loan_payments").select("outsider_loan_id").eq("id", data.id).single();
    await supabaseAdmin.from("outsider_loan_payments").delete().eq("id", data.id);
    if (row?.outsider_loan_id) await refreshOutsiderLoanStatus(supabaseAdmin, row.outsider_loan_id);
    await log(admin, "Deleted outsider payment", data.id);
    return { ok: true };
  });
