import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() {
  return "admin";
}
async function log(admin: string, action: string, memberId: string | null, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: memberId, notes });
}

function monthsElapsed(loanDate: string, payDate: string) {
  const a = new Date(loanDate);
  const b = new Date(payDate);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}

function defaultFundCycleEnd(loanDate: string) {
  const d = new Date(loanDate);
  return `${d.getFullYear()}-12-31`;
}

const STATUS = ["active", "partially_paid", "paid", "overdue", "restructured"] as const;

export const addLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        member_id: z.string().uuid(),
        principal: z.number().positive(),
        loan_date: z.string().min(8).max(20),
        fund_cycle_end: z.string().min(8).max(20).optional().nullable(),
        monthly_interest_rate: z.number().min(0).max(1).default(0.05),
        status: z.enum(STATUS).default("active"),
        notes: z.string().max(1000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      member_id: data.member_id,
      principal: data.principal,
      loan_date: data.loan_date,
      fund_cycle_end: data.fund_cycle_end || defaultFundCycleEnd(data.loan_date),
      monthly_interest_rate: data.monthly_interest_rate,
      status: data.status,
      notes: data.notes ?? null,
    };
    const { error, data: row } = await supabaseAdmin.from("loans").insert(payload as any).select().single();
    if (error) throw new Error(error.message);
    await log(admin, "Added loan", data.member_id, `Principal ${data.principal}`);
    return row;
  });

export const updateLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        principal: z.number().positive().optional(),
        loan_date: z.string().min(8).max(20).optional(),
        fund_cycle_end: z.string().min(8).max(20).optional().nullable(),
        monthly_interest_rate: z.number().min(0).max(1).optional(),
        status: z.enum(STATUS).optional(),
        notes: z.string().max(1000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("loans")
      .update(patch as any)
      .eq("id", id)
      .select("member_id")
      .single();
    if (error) throw new Error(error.message);
    await log(admin, "Updated loan", row.member_id);
    return { ok: true };
  });

export const deleteLoan = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("loans").select("member_id").eq("id", data.id).single();
    await supabaseAdmin.from("loans").delete().eq("id", data.id);
    await log(admin, "Deleted loan", row?.member_id ?? null);
    return { ok: true };
  });

async function refreshLoanStatus(supabaseAdmin: any, loanId: string) {
  const { data: loan } = await supabaseAdmin.from("loans").select("principal, status").eq("id", loanId).single();
  if (!loan) return;
  const { data: pays } = await supabaseAdmin.from("loan_payments").select("principal_paid").eq("loan_id", loanId);
  const paid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
  const principal = Number(loan.principal);
  let status = loan.status as string;
  if (paid >= principal) status = "paid";
  else if (paid > 0) status = "partially_paid";
  else if (status === "paid" || status === "partially_paid") status = "active";
  await supabaseAdmin.from("loans").update({ status }).eq("id", loanId);
}

// Add payment using a single Amount field. Splits to interest first, then principal.
export const addLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        loan_id: z.string().uuid(),
        date: z.string().min(8).max(20),
        amount: z.number().positive(),
        notes: z.string().max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: loan } = await supabaseAdmin
      .from("loans")
      .select("member_id, principal, loan_date, monthly_interest_rate")
      .eq("id", data.loan_id)
      .single();
    if (!loan) throw new Error("Loan not found");

    const { data: pays } = await supabaseAdmin
      .from("loan_payments")
      .select("principal_paid, interest_paid")
      .eq("loan_id", data.loan_id);
    const principalPaid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
    const intPaid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
    const remaining = Math.max(0, Number(loan.principal) - principalPaid);
    const rate = Number(loan.monthly_interest_rate || 0.05);
    const months = monthsElapsed(loan.loan_date, data.date);
    const accrued = months * remaining * rate;
    const interestDue = Math.max(0, accrued - intPaid);

    const toInterest = Math.min(data.amount, interestDue);
    const toPrincipal = Math.min(data.amount - toInterest, remaining);

    const { error } = await supabaseAdmin.from("loan_payments").insert({
      loan_id: data.loan_id,
      date: data.date,
      principal_paid: toPrincipal,
      interest_paid: toInterest,
      notes: data.notes ?? null,
    });
    if (error) throw new Error(error.message);

    await refreshLoanStatus(supabaseAdmin, data.loan_id);
    await log(admin, "Added loan payment", loan.member_id, `amt=${data.amount} int=${toInterest} prin=${toPrincipal}`);
    return { ok: true, applied_to_interest: toInterest, applied_to_principal: toPrincipal };
  });

export const updateLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        date: z.string().min(8).max(20).optional(),
        principal_paid: z.number().min(0).optional(),
        interest_paid: z.number().min(0).optional(),
        notes: z.string().max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("loan_payments")
      .update(patch as any)
      .eq("id", id)
      .select("loan_id, loans!inner(member_id)")
      .single();
    if (error) throw new Error(error.message);
    await refreshLoanStatus(supabaseAdmin, (row as any).loan_id);
    await log(admin, "Edited loan payment", (row as any)?.loans?.member_id ?? null);
    return { ok: true };
  });

export const deleteLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("loan_payments").select("loan_id").eq("id", data.id).single();
    await supabaseAdmin.from("loan_payments").delete().eq("id", data.id);
    if (row?.loan_id) await refreshLoanStatus(supabaseAdmin, row.loan_id);
    await log(admin, "Deleted loan payment", null, `payment=${data.id}`);
    return { ok: true };
  });
