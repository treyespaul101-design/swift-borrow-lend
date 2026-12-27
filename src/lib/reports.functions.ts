import { activeRead } from "./financial-reads";
import { createServerFn } from "@tanstack/react-start";

export const getReportsBundle = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("./authorization.server")).requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [m, c, l, p, ob, ol, op, log] = await Promise.all([
    supabaseAdmin.from("members").select("id, name, member_code, starting_balance, status"),
    activeRead(supabaseAdmin, "contributions").select("*").order("date", { ascending: false }),
    activeRead(supabaseAdmin, "loans").select("*"),
    activeRead(supabaseAdmin, "loan_payments")
      .select("*, loans!inner(member_id)")
      .order("date", { ascending: false }),
    supabaseAdmin.from("outsider_borrowers").select("id, name, referred_by_name"),
    activeRead(supabaseAdmin, "outsider_loans").select("*"),
    activeRead(supabaseAdmin, "outsider_loan_payments")
      .select("*, outsider_loans!inner(outsider_id)")
      .order("date", { ascending: false }),
    supabaseAdmin
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  return {
    members: m.data ?? [],
    contributions: c.data ?? [],
    loans: l.data ?? [],
    payments: p.data ?? [],
    outsiders: ob.data ?? [],
    outsiderLoans: ol.data ?? [],
    outsiderPayments: op.data ?? [],
    // Names and amounts typed into the log are hidden on screen; stored rows are unchanged.
    activityLog: (log.data ?? []).map((r: any) =>
      ["Added outsider borrower", "Added personal loan"].includes(r.action) ? { ...r, notes: null } : r),
  };
});
