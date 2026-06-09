import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() {
  return "admin";
}
async function log(admin: string, action: string, memberId: string | null, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: memberId, notes });
}

export const addLoan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        member_id: z.string().uuid(),
        principal: z.number().positive(),
        loan_date: z.string().min(8).max(20),
        due_date: z.string().min(8).max(20).optional().nullable(),
        monthly_interest_rate: z.number().min(0).max(1).default(0.05),
        status: z.enum(["active", "paid", "overdue", "restructured"]).default("active"),
        notes: z.string().max(1000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error, data: row } = await supabaseAdmin.from("loans").insert(data).select().single();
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
        due_date: z.string().min(8).max(20).optional().nullable(),
        monthly_interest_rate: z.number().min(0).max(1).optional(),
        status: z.enum(["active", "paid", "overdue", "restructured"]).optional(),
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
      .update(patch)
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
    const { data: row } = await supabaseAdmin
      .from("loans")
      .select("member_id")
      .eq("id", data.id)
      .single();
    await supabaseAdmin.from("loans").delete().eq("id", data.id);
    await log(admin, "Deleted loan", row?.member_id ?? null);
    return { ok: true };
  });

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
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: loan } = await supabaseAdmin
      .from("loans")
      .select("member_id, principal")
      .eq("id", data.loan_id)
      .single();
    const { error } = await supabaseAdmin.from("loan_payments").insert(data);
    if (error) throw new Error(error.message);

    // auto-mark loan paid if balance reaches zero
    const { data: pays } = await supabaseAdmin
      .from("loan_payments")
      .select("principal_paid")
      .eq("loan_id", data.loan_id);
    const paid = (pays ?? []).reduce((s, x) => s + Number(x.principal_paid || 0), 0);
    if (loan && paid >= Number(loan.principal)) {
      await supabaseAdmin.from("loans").update({ status: "paid" }).eq("id", data.loan_id);
    }

    await log(admin, "Added loan payment", loan?.member_id ?? null, `${data.principal_paid}+${data.interest_paid}`);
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
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("loan_payments")
      .update(patch)
      .eq("id", id)
      .select("loan_id, loans!inner(member_id)")
      .single();
    if (error) throw new Error(error.message);
    await log(admin, "Edited loan payment", (row as any)?.loans?.member_id ?? null);
    return { ok: true };
  });

export const deleteLoanPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("loan_payments").delete().eq("id", data.id);
    await log(admin, "Deleted loan payment", null, `payment=${data.id}`);
    return { ok: true };
  });
