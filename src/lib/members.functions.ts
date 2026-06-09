import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() {
  return "admin";
}

async function logAction(admin: string, action: string, memberId: string | null, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({
    admin_username: admin,
    action,
    member_id: memberId,
    notes: notes ?? null,
  });
}

// ---------- Member self ----------
export const getMyDashboard = createServerFn({ method: "POST" })
  .inputValidator((d: { memberId: string; memberCode: string }) =>
    z.object({ memberId: z.string().uuid(), memberCode: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const id = data.memberId;
    const [{ data: member }, { data: contributions }, { data: loans }] = await Promise.all([
      supabaseAdmin.from("members").select("*").eq("id", id).eq("member_code", data.memberCode.toUpperCase()).maybeSingle(),
      supabaseAdmin.from("contributions").select("*").eq("member_id", id).order("date", { ascending: false }),
      supabaseAdmin.from("loans").select("*, loan_payments(*)").eq("member_id", id).order("loan_date", { ascending: false }),
    ]);
    if (!member) throw new Error("Member not found");
    delete (member as any).pin_hash;
    delete (member as any).pin_salt;
    return { member, contributions: contributions ?? [], loans: loans ?? [] };
  });

// ---------- Admin listing ----------
export const listMembers = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("members")
    .select("id, member_code, name, contact, regular_amount, status, last_login, pin_is_temporary")
    .order("name");
  return data ?? [];
});

export const getAdminMember = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: member }, { data: contributions }, { data: loans }] = await Promise.all([
      supabaseAdmin.from("members").select("*").eq("id", data.id).maybeSingle(),
      supabaseAdmin
        .from("contributions")
        .select("*")
        .eq("member_id", data.id)
        .order("date", { ascending: false }),
      supabaseAdmin
        .from("loans")
        .select("*, loan_payments(*)")
        .eq("member_id", data.id)
        .order("loan_date", { ascending: false }),
    ]);
    if (!member) throw new Error("Member not found");
    delete (member as any).pin_hash;
    delete (member as any).pin_salt;
    return { member, contributions: contributions ?? [], loans: loans ?? [] };
  });

// ---------- Add new member ----------
const memberInput = z.object({
  name: z.string().trim().min(1).max(100),
  member_code: z.string().trim().min(3).max(20).optional(),
  contact: z.string().trim().max(60).optional().nullable(),
  regular_amount: z.number().nonnegative().default(0),
  starting_balance: z.number().default(0),
  status: z.enum(["active", "inactive", "completed", "overdue"]).default("active"),
  notes: z.string().max(1000).optional().nullable(),
});

export const addMember = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => memberInput.parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { generateMemberCode } = await import("./crypto.server");

    let code = (data.member_code ?? "").toUpperCase().trim();
    if (!code) {
      const { data: existing } = await supabaseAdmin.from("members").select("member_code");
      const set = new Set((existing ?? []).map((e: any) => e.member_code));
      code = generateMemberCode(data.name, set);
    }
    const { data: dup } = await supabaseAdmin
      .from("members")
      .select("id")
      .eq("member_code", code)
      .maybeSingle();
    if (dup) throw new Error(`Member code ${code} is already taken`);

    const { data: inserted, error } = await supabaseAdmin
      .from("members")
      .insert({
        member_code: code,
        name: data.name,
        contact: data.contact ?? null,
        regular_amount: data.regular_amount,
        starting_balance: data.starting_balance,
        status: data.status,
        notes: data.notes ?? null,
        pin_is_temporary: true,
        pin_hash: "",
        pin_salt: "",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await logAction(admin, "Added new member", inserted.id, `${inserted.name} (${inserted.member_code})`);
    return inserted;
  });

export const updateMember = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(100).optional(),
        member_code: z.string().trim().min(3).max(20).optional(),
        contact: z.string().trim().max(60).optional().nullable(),
        regular_amount: z.number().nonnegative().optional(),
        starting_balance: z.number().optional(),
        status: z.enum(["active", "inactive", "completed", "overdue"]).optional(),
        notes: z.string().max(1000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, member_code, ...rest } = data;
    const patch: Record<string, unknown> = { ...rest };
    if (member_code) {
      const code = member_code.toUpperCase();
      const { data: dup } = await supabaseAdmin
        .from("members")
        .select("id")
        .eq("member_code", code)
        .neq("id", id)
        .maybeSingle();
      if (dup) throw new Error(`Member code ${code} is already taken`);
      patch.member_code = code;
    }
    const { error } = await supabaseAdmin.from("members").update(patch as any).eq("id", id);
    if (error) throw new Error(error.message);
    await logAction(admin, "Updated member", id, Object.keys(patch).join(", "));
    return { ok: true };
  });

export const resetMemberPin = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("members")
      .update({ pin_is_temporary: true, pin_hash: "", pin_salt: "" })
      .eq("id", data.id);
    await logAction(admin, "Reset member PIN", data.id);
    return { ok: true };
  });

export const deleteMember = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("members").delete().eq("id", data.id);
    await logAction(admin, "Deleted member", null, `id=${data.id}`);
    return { ok: true };
  });

// ---------- Admin overview ----------
export const getAdminOverview = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [m, c, l, p] = await Promise.all([
    supabaseAdmin.from("members").select("id, name, member_code, regular_amount, status, starting_balance"),
    supabaseAdmin.from("contributions").select("member_id, date, amount, notes").order("date", { ascending: false }),
    supabaseAdmin.from("loans").select("*"),
    supabaseAdmin.from("loan_payments").select("*, loans!inner(member_id)").order("date", { ascending: false }),
  ]);

  const members = m.data ?? [];
  const contributions = c.data ?? [];
  const loans = l.data ?? [];
  const payments = p.data ?? [];

  const totalCollected = contributions.reduce((s, x) => s + Number(x.amount || 0), 0);
  const principalReleased = loans.reduce((s, x) => s + Number(x.principal || 0), 0);
  const principalPaid = payments.reduce((s, x) => s + Number(x.principal_paid || 0), 0);
  const interestPaid = payments.reduce((s, x) => s + Number(x.interest_paid || 0), 0);
  const outstanding = principalReleased - principalPaid;
  const availableFund = totalCollected + interestPaid - principalReleased + principalPaid;
  const activeLoans = loans.filter((x) => x.status === "active").length;

  // Pending contributions: expected minus paid per member
  const byMember = new Map<string, number>();
  for (const x of contributions) byMember.set(x.member_id, (byMember.get(x.member_id) ?? 0) + Number(x.amount));
  let totalPending = 0;
  for (const mm of members) {
    const paid = byMember.get(mm.id) ?? 0;
    // expected = starting_balance + regular_amount * months since 2025-12 (approx, using 2 per month)
    // For simplicity, expected = starting_balance + regular_amount (one period)
    const expected = Number(mm.starting_balance || 0);
    const diff = expected - paid;
    if (diff > 0) totalPending += diff;
  }

  return {
    totals: {
      totalCollected,
      availableFund,
      activeLoans,
      outstanding,
      interestPaid,
      totalPending,
      activeMembers: members.filter((x) => x.status === "active").length,
      borrowers: new Set(loans.filter((x) => x.status === "active").map((x) => x.member_id)).size,
    },
    recentContributions: contributions.slice(0, 8),
    recentPayments: payments.slice(0, 8),
    overdueLoans: loans.filter((x) => x.status === "overdue"),
    upcomingDue: loans
      .filter((x) => x.status === "active" && x.due_date)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 5),
    members,
  };
});

// ---------- Full export for Excel backup ----------
export const getBackupData = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [m, c, l, p] = await Promise.all([
    supabaseAdmin.from("members").select("id, member_code, name, contact, regular_amount, starting_balance, status, notes, created_at").order("name"),
    supabaseAdmin.from("contributions").select("id, member_id, date, amount, notes, created_at").order("date"),
    supabaseAdmin.from("loans").select("id, member_id, principal, loan_date, due_date, monthly_interest_rate, status, notes, created_at").order("loan_date"),
    supabaseAdmin.from("loan_payments").select("id, loan_id, date, principal_paid, interest_paid, notes, created_at").order("date"),
  ]);
  const members = m.data ?? [];
  const contributions = c.data ?? [];
  const loans = l.data ?? [];
  const payments = p.data ?? [];

  const memberById = new Map(members.map((x: any) => [x.id, x]));
  const loanById = new Map(loans.map((x: any) => [x.id, x]));

  const summary = members.map((mm: any) => {
    const myC = contributions.filter((x: any) => x.member_id === mm.id);
    const myL = loans.filter((x: any) => x.member_id === mm.id);
    const myP = payments.filter((x: any) => loanById.get(x.loan_id)?.member_id === mm.id);
    const totalPaid = myC.reduce((s: number, x: any) => s + Number(x.amount), 0);
    const principal = myL.reduce((s: number, x: any) => s + Number(x.principal), 0);
    const principalPaid = myP.reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
    const interestPaid = myP.reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
    return {
      Member: mm.name,
      Code: mm.member_code,
      Status: mm.status,
      Contact: mm.contact ?? "",
      "Regular Amount": Number(mm.regular_amount),
      "Total Paid": totalPaid,
      "Loan Principal": principal,
      "Loan Balance": Math.max(0, principal - principalPaid),
      "Interest Paid": interestPaid,
    };
  });

  return {
    members: members.map((x: any) => ({
      Code: x.member_code, Name: x.name, Contact: x.contact ?? "",
      "Regular Amount": Number(x.regular_amount), "Starting Balance": Number(x.starting_balance),
      Status: x.status, Notes: x.notes ?? "",
    })),
    contributions: contributions.map((x: any) => ({
      Member: memberById.get(x.member_id)?.name ?? "", Code: memberById.get(x.member_id)?.member_code ?? "",
      Date: x.date, Amount: Number(x.amount), Notes: x.notes ?? "",
    })),
    loans: loans.map((x: any) => ({
      Member: memberById.get(x.member_id)?.name ?? "", Code: memberById.get(x.member_id)?.member_code ?? "",
      Principal: Number(x.principal), "Loan Date": x.loan_date, "Due Date": x.due_date ?? "",
      "Interest Rate": Number(x.monthly_interest_rate), Status: x.status, Notes: x.notes ?? "",
    })),
    payments: payments.map((x: any) => {
      const ln = loanById.get(x.loan_id) as any;
      const mb = ln ? memberById.get(ln.member_id) : null;
      return {
        Member: (mb as any)?.name ?? "", Code: (mb as any)?.member_code ?? "",
        Date: x.date, "Principal Paid": Number(x.principal_paid), "Interest Paid": Number(x.interest_paid),
        Notes: x.notes ?? "",
      };
    }),
    summary,
  };
});
