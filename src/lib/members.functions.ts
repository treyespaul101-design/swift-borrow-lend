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

// ---------- Admin listing (with aggregates for mobile-friendly table) ----------
export const listMembers = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: members }, { data: contributions }, { data: loans }, { data: pays }] = await Promise.all([
    supabaseAdmin.from("members").select("id, member_code, name, contact, regular_amount, status, last_login, pin_is_temporary, starting_balance").order("name"),
    supabaseAdmin.from("contributions").select("member_id, amount"),
    supabaseAdmin.from("loans").select("id, member_id, principal"),
    supabaseAdmin.from("loan_payments").select("loan_id, principal_paid"),
  ]);
  const paidByMember = new Map<string, number>();
  for (const c of contributions ?? []) paidByMember.set(c.member_id, (paidByMember.get(c.member_id) ?? 0) + Number(c.amount || 0));
  const paidByLoan = new Map<string, number>();
  for (const p of pays ?? []) paidByLoan.set(p.loan_id, (paidByLoan.get(p.loan_id) ?? 0) + Number(p.principal_paid || 0));
  const principalByMember = new Map<string, number>();
  const principalPaidByMember = new Map<string, number>();
  for (const l of loans ?? []) {
    principalByMember.set(l.member_id, (principalByMember.get(l.member_id) ?? 0) + Number(l.principal || 0));
    principalPaidByMember.set(l.member_id, (principalPaidByMember.get(l.member_id) ?? 0) + (paidByLoan.get(l.id) ?? 0));
  }
  return (members ?? []).map((m: any) => {
    const totalPaid = paidByMember.get(m.id) ?? 0;
    const principal = principalByMember.get(m.id) ?? 0;
    const principalPaid = principalPaidByMember.get(m.id) ?? 0;
    return { ...m, _totalPaid: totalPaid, _loanBalance: Math.max(0, principal - principalPaid) };
  });
});


export const getAdminMember = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: member }, { data: contributions }, { data: loans }, { data: referredOutsiders }] = await Promise.all([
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
      supabaseAdmin
        .from("outsider_borrowers")
        .select("*, outsider_loans(*, outsider_loan_payments(*))")
        .eq("referred_by_member_id", data.id),
    ]);
    if (!member) throw new Error("Member not found");
    delete (member as any).pin_hash;
    delete (member as any).pin_salt;
    return { member, contributions: contributions ?? [], loans: loans ?? [], referredOutsiders: referredOutsiders ?? [] };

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

// ---------- Helpers ----------
function monthsElapsed(loanDate: string, today: Date) {
  const a = new Date(loanDate);
  let m = (today.getFullYear() - a.getFullYear()) * 12 + (today.getMonth() - a.getMonth());
  if (today.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}
function nextInterestDate(loanDate: string, today: Date) {
  const a = new Date(loanDate);
  const me = monthsElapsed(loanDate, today);
  const next = new Date(a);
  next.setMonth(a.getMonth() + me + 1);
  return next.toISOString().slice(0, 10);
}

// ---------- Admin overview ----------
export const getAdminOverview = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [m, c, l, p, ob, ol, op] = await Promise.all([
    supabaseAdmin.from("members").select("id, name, member_code, regular_amount, status, starting_balance"),
    supabaseAdmin.from("contributions").select("member_id, date, amount, notes").order("date", { ascending: false }),
    supabaseAdmin.from("loans").select("*"),
    supabaseAdmin.from("loan_payments").select("*, loans!inner(member_id)").order("date", { ascending: false }),
    supabaseAdmin.from("outsider_borrowers").select("id, name, referred_by_name"),
    supabaseAdmin.from("outsider_loans").select("*"),
    supabaseAdmin.from("outsider_loan_payments").select("*"),
  ]);

  const members = m.data ?? [];
  const contributions = c.data ?? [];
  const loans = l.data ?? [];
  const payments = p.data ?? [];
  const outsiders = ob.data ?? [];
  const outsiderLoans = ol.data ?? [];
  const outsiderPayments = op.data ?? [];

  const totalCollected = contributions.reduce((s, x) => s + Number(x.amount || 0), 0);
  const principalReleased = loans.reduce((s, x) => s + Number(x.principal || 0), 0);
  const principalPaid = payments.reduce((s, x) => s + Number(x.principal_paid || 0), 0);
  const interestPaid = payments.reduce((s, x) => s + Number(x.interest_paid || 0), 0);
  const outstanding = principalReleased - principalPaid;

  const outsiderPrincipal = outsiderLoans.reduce((s: number, x: any) => s + Number(x.principal || 0), 0);
  const outsiderPrincipalPaid = outsiderPayments.reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
  const outsiderInterestPaid = outsiderPayments.reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
  const outsiderOutstanding = outsiderPrincipal - outsiderPrincipalPaid;

  const availableFund = totalCollected + interestPaid + outsiderInterestPaid - outstanding - outsiderOutstanding;
  const activeLoans = loans.filter((x) => x.status !== "paid").length;

  const today = new Date();

  type Reminder = {
    name: string;
    type: "Member Borrower" | "Outsider Borrower";
    referredBy?: string | null;
    principal: number;
    loanDate: string;
    nextInterestDate: string;
    interestDue: number;
    balance: number;
    status: string;
  };
  const reminders: Reminder[] = [];

  const paysByLoan = new Map<string, any[]>();
  for (const pp of payments) {
    const arr = paysByLoan.get(pp.loan_id) ?? [];
    arr.push(pp); paysByLoan.set(pp.loan_id, arr);
  }
  const memberById = new Map(members.map((mm: any) => [mm.id, mm]));
  for (const ln of loans) {
    if (ln.status === "paid") continue;
    const ps = paysByLoan.get(ln.id) ?? [];
    const pPaid = ps.reduce((s, x: any) => s + Number(x.principal_paid || 0), 0);
    const iPaid = ps.reduce((s, x: any) => s + Number(x.interest_paid || 0), 0);
    const bal = Math.max(0, Number(ln.principal) - pPaid);
    if (bal <= 0) continue;
    const rate = Number(ln.monthly_interest_rate || 0.05);
    const me = monthsElapsed(ln.loan_date, today);
    const due = Math.max(0, me * bal * rate - iPaid);
    const nm: any = memberById.get(ln.member_id);
    reminders.push({
      name: nm?.name ?? "—", type: "Member Borrower",
      principal: Number(ln.principal), loanDate: ln.loan_date,
      nextInterestDate: nextInterestDate(ln.loan_date, today),
      interestDue: due, balance: bal, status: ln.status,
    });
  }
  const opaysByLoan = new Map<string, any[]>();
  for (const pp of outsiderPayments) {
    const arr = opaysByLoan.get(pp.outsider_loan_id) ?? [];
    arr.push(pp); opaysByLoan.set(pp.outsider_loan_id, arr);
  }
  const outsiderById = new Map(outsiders.map((o: any) => [o.id, o]));
  let outsiderInterestDueTotal = 0;
  for (const ln of outsiderLoans) {
    if (ln.status === "paid") continue;
    const ps = opaysByLoan.get(ln.id) ?? [];
    const pPaid = ps.reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
    const iPaid = ps.reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
    const bal = Math.max(0, Number(ln.principal) - pPaid);
    if (bal <= 0) continue;
    const rate = Number(ln.monthly_interest_rate || 0.05);
    const me = monthsElapsed(ln.loan_date, today);
    const due = Math.max(0, me * bal * rate - iPaid);
    outsiderInterestDueTotal += due;
    const ob2: any = outsiderById.get(ln.outsider_id);
    reminders.push({
      name: ob2?.name ?? "—", type: "Outsider Borrower",
      referredBy: ob2?.referred_by_name ?? null,
      principal: Number(ln.principal), loanDate: ln.loan_date,
      nextInterestDate: nextInterestDate(ln.loan_date, today),
      interestDue: due, balance: bal, status: ln.status,
    });
  }
  reminders.sort((a, b) => a.nextInterestDate.localeCompare(b.nextInterestDate));

  const byMember = new Map<string, number>();
  for (const x of contributions) byMember.set(x.member_id, (byMember.get(x.member_id) ?? 0) + Number(x.amount));
  let totalPending = 0;
  for (const mm of members) {
    const paid = byMember.get(mm.id) ?? 0;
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
      borrowers: new Set(loans.filter((x) => x.status !== "paid").map((x) => x.member_id)).size,
    },
    outsiderTotals: {
      borrowers: outsiders.length,
      balance: Math.max(0, outsiderOutstanding),
      interestDue: outsiderInterestDueTotal,
      interestCollected: outsiderInterestPaid,
    },
    recentContributions: contributions.slice(0, 8),
    recentPayments: payments.slice(0, 8),
    overdueLoans: loans.filter((x) => x.status === "overdue"),
    interestReminders: reminders.slice(0, 8),
    members,
  };
});

// ---------- Full export for Excel backup ----------
export const getBackupData = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [m, c, l, p, ob, ol, op] = await Promise.all([
    supabaseAdmin.from("members").select("id, member_code, name, contact, regular_amount, starting_balance, status, notes, created_at").order("name"),
    supabaseAdmin.from("contributions").select("id, member_id, date, amount, notes, created_at").order("date"),
    supabaseAdmin.from("loans").select("id, member_id, principal, loan_date, fund_cycle_end, monthly_interest_rate, status, notes, created_at").order("loan_date"),
    supabaseAdmin.from("loan_payments").select("id, loan_id, date, principal_paid, interest_paid, notes, created_at").order("date"),
    supabaseAdmin.from("outsider_borrowers").select("*").order("name"),
    supabaseAdmin.from("outsider_loans").select("*").order("loan_date"),
    supabaseAdmin.from("outsider_loan_payments").select("*").order("date"),
  ]);
  const members = m.data ?? [];
  const contributions = c.data ?? [];
  const loans = l.data ?? [];
  const payments = p.data ?? [];
  const outsiders = ob.data ?? [];
  const outsiderLoans = ol.data ?? [];
  const outsiderPayments = op.data ?? [];

  const memberById = new Map(members.map((x: any) => [x.id, x]));
  const loanById = new Map(loans.map((x: any) => [x.id, x]));
  const outsiderById = new Map(outsiders.map((x: any) => [x.id, x]));
  const oloanById = new Map(outsiderLoans.map((x: any) => [x.id, x]));

  const summary = members.map((mm: any) => {
    const myC = contributions.filter((x: any) => x.member_id === mm.id);
    const myL = loans.filter((x: any) => x.member_id === mm.id);
    const myP = payments.filter((x: any) => (loanById.get(x.loan_id) as any)?.member_id === mm.id);
    const totalPaid = myC.reduce((s: number, x: any) => s + Number(x.amount), 0);
    const principal = myL.reduce((s: number, x: any) => s + Number(x.principal), 0);
    const principalPaid = myP.reduce((s: number, x: any) => s + Number(x.principal_paid || 0), 0);
    const interestPaid = myP.reduce((s: number, x: any) => s + Number(x.interest_paid || 0), 0);
    return {
      Member: mm.name, Code: mm.member_code, Status: mm.status, Contact: mm.contact ?? "",
      "Regular Amount": Number(mm.regular_amount), "Total Paid": totalPaid,
      "Loan Principal": principal, "Loan Balance": Math.max(0, principal - principalPaid),
      "Interest Paid": interestPaid,
    };
  });

  const today = new Date();
  function accruedFor(loanDate: string, rate: number, principal: number, principalPaid: number) {
    const a = new Date(loanDate);
    let me = (today.getFullYear() - a.getFullYear()) * 12 + (today.getMonth() - a.getMonth());
    if (today.getDate() < a.getDate()) me -= 1;
    me = Math.max(0, me);
    return me * Math.max(0, principal - principalPaid) * rate;
  }

  return {
    members: members.map((x: any) => ({
      Code: x.member_code, Name: x.name, Contact: x.contact ?? "",
      "Regular Amount": Number(x.regular_amount), "Starting Balance": Number(x.starting_balance),
      Status: x.status, Notes: x.notes ?? "",
    })),
    contributions: contributions.map((x: any) => ({
      Member: (memberById.get(x.member_id) as any)?.name ?? "", Code: (memberById.get(x.member_id) as any)?.member_code ?? "",
      Date: x.date, Amount: Number(x.amount), Notes: x.notes ?? "",
    })),
    loans: loans.map((x: any) => {
      const myP = payments.filter((q: any) => q.loan_id === x.id);
      const pp = myP.reduce((s: number, q: any) => s + Number(q.principal_paid || 0), 0);
      const ip = myP.reduce((s: number, q: any) => s + Number(q.interest_paid || 0), 0);
      const accrued = accruedFor(x.loan_date, Number(x.monthly_interest_rate || 0.05), Number(x.principal), pp);
      return {
        Member: (memberById.get(x.member_id) as any)?.name ?? "", Code: (memberById.get(x.member_id) as any)?.member_code ?? "",
        Principal: Number(x.principal), "Loan Date": x.loan_date, "Fund Cycle End": x.fund_cycle_end ?? "",
        "Interest Rate": Number(x.monthly_interest_rate),
        "Principal Paid": pp,
        "Interest Paid": ip,
        "Remaining Loan Balance": Math.max(0, Number(x.principal) - pp),
        "Remaining Interest Due": Math.max(0, accrued - ip),
        "Advance Interest Credit": Math.max(0, ip - accrued),
        Status: x.status, Notes: x.notes ?? "",
      };
    }),
    payments: payments.map((x: any) => {
      const ln = loanById.get(x.loan_id) as any;
      const mb = ln ? memberById.get(ln.member_id) : null;
      const remainingP = ln ? Math.max(0, Number(ln.principal) - payments.filter((q: any) => q.loan_id === ln.id && q.date <= x.date).reduce((s: number, q: any) => s + Number(q.principal_paid || 0), 0)) : 0;
      return {
        Member: (mb as any)?.name ?? "", Code: (mb as any)?.member_code ?? "",
        Date: x.date,
        "Principal Payment": Number(x.principal_paid),
        "Interest Payment": Number(x.interest_paid),
        "Remaining Loan Balance": remainingP,
        Notes: x.notes ?? "",
      };
    }),
    outsiders: outsiders.map((x: any) => {
      const guarantor = x.referred_by_member_id ? (memberById.get(x.referred_by_member_id) as any) : null;
      return {
        Name: x.name, Contact: x.contact ?? "", Address: x.address ?? "", Email: x.email ?? "",
        "Referred By": x.referred_by_name ?? "",
        "Guarantor Member Code": guarantor?.member_code ?? "",
        Relationship: x.relationship ?? "",
        Status: x.status, Notes: x.notes ?? "",
      };
    }),
    outsiderLoans: outsiderLoans.map((x: any) => {
      const myP = outsiderPayments.filter((q: any) => q.outsider_loan_id === x.id);
      const pp = myP.reduce((s: number, q: any) => s + Number(q.principal_paid || 0), 0);
      const ip = myP.reduce((s: number, q: any) => s + Number(q.interest_paid || 0), 0);
      const accrued = accruedFor(x.loan_date, Number(x.monthly_interest_rate || 0.05), Number(x.principal), pp);
      return {
        Outsider: (outsiderById.get(x.outsider_id) as any)?.name ?? "",
        Principal: Number(x.principal), "Loan Date": x.loan_date,
        "Fund Cycle End": x.fund_cycle_end ?? "", "Interest Rate": Number(x.monthly_interest_rate),
        "Principal Paid": pp,
        "Interest Paid": ip,
        "Remaining Loan Balance": Math.max(0, Number(x.principal) - pp),
        "Remaining Interest Due": Math.max(0, accrued - ip),
        "Advance Interest Credit": Math.max(0, ip - accrued),
        Status: x.status, Notes: x.notes ?? "",
      };
    }),
    outsiderPayments: outsiderPayments.map((x: any) => {
      const ln = oloanById.get(x.outsider_loan_id) as any;
      const ob2 = ln ? outsiderById.get(ln.outsider_id) : null;
      return {
        Outsider: (ob2 as any)?.name ?? "",
        Date: x.date,
        "Principal Payment": Number(x.principal_paid),
        "Interest Payment": Number(x.interest_paid),
        Notes: x.notes ?? "",
      };
    }),
    summary,
  };
});

