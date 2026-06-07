import { createServerFn } from "@tanstack/react-start";

async function requireAdmin() {
  const { getSession } = await import("./session.server");
  const session = await getSession();
  const s = session.data as Record<string, unknown>;
  if (!s || s.kind !== "admin") throw new Error("Admin only");
  return s.username as string;
}

export const importSeedData = createServerFn({ method: "POST" }).handler(async () => {
  const admin = await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { generateMemberCode } = await import("./crypto.server");
  const seedModule = await import("@/data/seed.json");
  const seed: any = (seedModule as any).default ?? seedModule;

  // Idempotent: only import if no members
  const { count } = await supabaseAdmin.from("members").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    return { ok: true, skipped: true, message: "Members already exist; skipped seed import." };
  }

  const usedCodes = new Set<string>();
  const codeByOldId = new Map<string, string>();
  const idByOldId = new Map<string, string>();

  for (const m of seed.members ?? []) {
    const code = generateMemberCode(m.name, usedCodes);
    usedCodes.add(code);
    codeByOldId.set(m.id, code);
    const { data: inserted, error } = await supabaseAdmin
      .from("members")
      .insert({
        member_code: code,
        name: m.name,
        regular_amount: Number(m.regular ?? 0),
        starting_balance: 0,
        status: "active",
        pin_is_temporary: true,
        pin_hash: "",
        pin_salt: "",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    idByOldId.set(m.id, inserted.id);

    // contributions from payments
    if (Array.isArray(m.payments) && m.payments.length) {
      const rows = m.payments.map((p: any) => ({
        member_id: inserted.id,
        date: p.date,
        amount: Number(p.amount),
      }));
      await supabaseAdmin.from("contributions").insert(rows);
    }
  }

  // loans
  for (const l of seed.loans ?? []) {
    // try to map by borrower name
    const member = (seed.members ?? []).find((mm: any) => mm.name === l.borrower);
    const newId = member ? idByOldId.get(member.id) : undefined;
    if (!newId) continue;
    await supabaseAdmin.from("loans").insert({
      member_id: newId,
      principal: Number(l.principal ?? 0),
      loan_date: l.date,
      monthly_interest_rate: 0.05,
      status: (l.status || "active").toLowerCase().includes("closed") ? "paid" : "active",
    });
  }

  await supabaseAdmin
    .from("activity_log")
    .insert({ admin_username: admin, action: "Imported seed data", notes: `${seed.members?.length ?? 0} members` });

  return { ok: true, members: seed.members?.length ?? 0 };
});
