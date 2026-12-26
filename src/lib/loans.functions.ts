import { dbError } from "./db-error";
import { activeRead } from "./financial-reads";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function log(admin: string, action: string, memberId: string | null, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: memberId, notes });
}

// monthsElapsed kept for potential reuse; underscore-prefixed to avoid lint.
function _monthsElapsed(loanDate: string, payDate: string) {
  const a = new Date(loanDate);
  const b = new Date(payDate);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}
void _monthsElapsed;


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
    const admin = await (await import("./authorization.server")).requireAdmin();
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
    if (error) throw dbError(error);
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
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });

export const deleteLoan = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });

async function refreshLoanStatus(supabaseAdmin: any, loanId: string) {
  const { data: loan } = await activeRead(supabaseAdmin, "loans").select("principal, status").eq("id", loanId).single();
  if (!loan) return;
  const { data: pays } = await activeRead(supabaseAdmin, "loan_payments").select("principal_paid").eq("loan_id", loanId);
  const paid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
  const principal = Number(loan.principal);
  let status = loan.status as string;
  if (paid >= principal) status = "paid";
  else if (paid > 0) status = "partially_paid";
  else if (status === "paid" || status === "partially_paid") status = "active";
  await supabaseAdmin.from("loans").update({ status }).eq("id", loanId);
}

// Add payment using SEPARATE principal & interest fields. Extra interest becomes Advance Interest Credit.
export const addLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        loan_id: z.string().uuid(),
        date: z.string().min(8).max(20),
        principal_paid: z.number().min(0).default(0),
        interest_paid: z.number().min(0).default(0),
        notes: z.string().max(500).optional().nullable(),
      })
      .refine((v) => v.principal_paid > 0 || v.interest_paid > 0, "Enter principal or interest amount")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: loan } = await activeRead(supabaseAdmin, "loans")
      .select("member_id, principal")
      .eq("id", data.loan_id)
      .single();
    if (!loan) throw new Error("Loan not found");

    const { error } = await supabaseAdmin.from("loan_payments").insert({
      loan_id: data.loan_id,
      date: data.date,
      principal_paid: data.principal_paid,
      interest_paid: data.interest_paid,
      notes: data.notes ?? null,
    });
    if (error) throw dbError(error);

    await refreshLoanStatus(supabaseAdmin, data.loan_id);
    await log(admin, "Added loan payment", loan.member_id, `int=${data.interest_paid} prin=${data.principal_paid}`);
    return { ok: true };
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
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });

export const deleteLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });
