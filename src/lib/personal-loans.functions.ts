import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() { return "admin"; }
async function log(admin: string, action: string, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: null, notes });
}

const STATUS = ["active", "partially_paid", "paid", "restructured"] as const;

const loanInput = z.object({
  borrower_name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().max(120).optional().nullable(),
  principal: z.number().positive(),
  loan_date: z.string().min(8).max(20),
  status: z.enum(STATUS).default("active"),
  notes: z.string().max(1000).optional().nullable(),
});

export const listPersonalLoans = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as any;
  const [{ data: loans }, { data: pays }] = await Promise.all([
    sb.from("personal_loans").select("*").order("loan_date", { ascending: false }),
    sb.from("personal_loan_payments").select("*"),
  ]);
  const paidByLoan = new Map<string, number>();
  for (const p of pays ?? []) paidByLoan.set(p.personal_loan_id, (paidByLoan.get(p.personal_loan_id) ?? 0) + Number(p.principal_paid || 0));
  return (loans ?? []).map((l: any) => {
    const paid = paidByLoan.get(l.id) ?? 0;
    return { ...l, _paid: paid, _balance: Math.max(0, Number(l.principal) - paid) };
  });
});

export const getPersonalLoan = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: loan } = await sb.from("personal_loans").select("*, personal_loan_payments(*)").eq("id", data.id).maybeSingle();
    if (!loan) throw new Error("Personal loan not found");
    return { loan };
  });

export const addPersonalLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => loanInput.parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: row, error } = await sb.from("personal_loans").insert({
      borrower_name: data.borrower_name,
      relationship: data.relationship ?? null,
      principal: data.principal,
      loan_date: data.loan_date,
      status: data.status,
      notes: data.notes ?? null,
    }).select().single();
    if (error) throw new Error(error.message);
    await log(admin, "Added personal loan", `${data.borrower_name} ${data.principal}`);
    return row;
  });

export const updatePersonalLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => loanInput.partial().extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { id, ...patch } = data;
    const { error } = await sb.from("personal_loans").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    await log(admin, "Updated personal loan", id);
    return { ok: true };
  });

export const deletePersonalLoan = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    await sb.from("personal_loans").delete().eq("id", data.id);
    await log(admin, "Deleted personal loan", data.id);
    return { ok: true };
  });

async function refreshStatus(sb: any, loanId: string) {
  const { data: loan } = await sb.from("personal_loans").select("principal, status").eq("id", loanId).single();
  if (!loan) return;
  const { data: pays } = await sb.from("personal_loan_payments").select("principal_paid").eq("personal_loan_id", loanId);
  const paid = (pays ?? []).reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
  const principal = Number(loan.principal);
  let status = loan.status as string;
  if (paid >= principal) status = "paid";
  else if (paid > 0) status = "partially_paid";
  else if (status === "paid" || status === "partially_paid") status = "active";
  await sb.from("personal_loans").update({ status }).eq("id", loanId);
}

export const addPersonalPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    personal_loan_id: z.string().uuid(),
    date: z.string().min(8).max(20),
    principal_paid: z.number().positive(),
    notes: z.string().max(500).optional().nullable(),
  }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { error } = await sb.from("personal_loan_payments").insert({
      personal_loan_id: data.personal_loan_id,
      date: data.date,
      principal_paid: data.principal_paid,
      notes: data.notes ?? null,
    });
    if (error) throw new Error(error.message);
    await refreshStatus(sb, data.personal_loan_id);
    await log(admin, "Added personal payment", `${data.principal_paid}`);
    return { ok: true };
  });

export const updatePersonalPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    date: z.string().min(8).max(20).optional(),
    principal_paid: z.number().min(0).optional(),
    notes: z.string().max(500).optional().nullable(),
  }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { id, ...patch } = data;
    const { data: row, error } = await sb.from("personal_loan_payments").update(patch).eq("id", id).select("personal_loan_id").single();
    if (error) throw new Error(error.message);
    await refreshStatus(sb, row.personal_loan_id);
    await log(admin, "Updated personal payment", id);
    return { ok: true };
  });

export const deletePersonalPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: row } = await sb.from("personal_loan_payments").select("personal_loan_id").eq("id", data.id).single();
    await sb.from("personal_loan_payments").delete().eq("id", data.id);
    if (row?.personal_loan_id) await refreshStatus(sb, row.personal_loan_id);
    await log(admin, "Deleted personal payment", data.id);
    return { ok: true };
  });
