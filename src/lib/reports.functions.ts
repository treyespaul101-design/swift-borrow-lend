import { createServerFn } from "@tanstack/react-start";

export const getReportsBundle = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("./authorization.server")).requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [m, c, l, p, ob, ol, op, log] = await Promise.all([
    supabaseAdmin.from("members").select("id, name, member_code, starting_balance, status"),
    supabaseAdmin.from("contributions").select("*").order("date", { ascending: false }),
    supabaseAdmin.from("loans").select("*"),
    supabaseAdmin
      .from("loan_payments")
      .select("*, loans!inner(member_id)")
      .order("date", { ascending: false }),
    supabaseAdmin.from("outsider_borrowers").select("id, name, referred_by_name"),
    supabaseAdmin.from("outsider_loans").select("*"),
    supabaseAdmin
      .from("outsider_loan_payments")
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
    activityLog: log.data ?? [],
  };
});
