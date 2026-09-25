import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CurrentUser =
  | { kind: "member"; memberId: string; memberCode: string }
  | { kind: "outsider"; outsiderId: string; outsiderCode: string }
  | { kind: "admin"; username: string }
  | null;

export const lookupMemberAccess = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) =>
    z.object({ code: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const code = data.code.trim().toUpperCase();
    const { count } = await supabaseAdmin.from("members").select("id", { count: "exact", head: true });

    if ((count ?? 0) === 0) {
      return {
        ok: false as const,
        message: "No member data found, please import seed data first",
      };
    }

    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id, member_code, status")
      .eq("member_code", code)
      .maybeSingle();

    if (!member || (member.status ?? "").toLowerCase() === "inactive") {
      return { ok: false as const, message: "Member code not found." };
    }

    await supabaseAdmin.from("members").update({ last_login: new Date().toISOString() }).eq("id", member.id);

    return {
      ok: true as const,
      message: "Member login success",
      member: { memberId: member.id, memberCode: member.member_code },
    };
  });

export const lookupOutsiderAccess = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) =>
    z.object({ code: z.string().trim().min(4).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();
    const { data: row } = await supabaseAdmin
      .from("outsider_borrowers")
      .select("id, access_code, status")
      .eq("access_code" as any, code)
      .maybeSingle();
    const r = row as any;
    if (!r || (r.status ?? "").toLowerCase() === "inactive") {
      return { ok: false as const, message: "Access code not found." };
    }
    return {
      ok: true as const,
      message: "Borrower login success",
      outsider: { outsiderId: r.id as string, outsiderCode: r.access_code as string },
    };
  });

export const getOutsiderDashboard = createServerFn({ method: "POST" })
  .inputValidator((d: { outsiderId: string; outsiderCode: string }) =>
    z.object({ outsiderId: z.string().uuid(), outsiderCode: z.string().trim().min(4).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("outsider_borrowers")
      .select("id, name, contact, status, access_code")
      .eq("id", data.outsiderId)
      .maybeSingle();
    const b = row as any;
    if (!b || b.access_code !== data.outsiderCode.toUpperCase() || (b.status ?? "").toLowerCase() === "inactive") {
      throw new Error("Access denied. Please sign in again.");
    }
    const { data: loans } = await supabaseAdmin
      .from("outsider_loans")
      .select("id, principal, loan_date, fund_cycle_end, monthly_interest_rate, status, outsider_loan_payments(id, date, principal_paid, interest_paid, notes)")
      .eq("outsider_id", b.id)
      .order("loan_date", { ascending: false });
    return {
      borrower: { id: b.id, name: b.name, contact: b.contact, status: b.status, code: b.access_code },
      loans: (loans ?? []).map((l: any) => ({ ...l, payments: l.outsider_loan_payments ?? [] })),
    };
  });
