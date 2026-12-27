import { activeRead } from "./financial-reads";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CurrentUser =
  | { kind: "member"; memberId: string; memberCode: string }
  | { kind: "outsider"; outsiderId: string; outsiderCode: string }
  | { kind: "admin"; username: string }
  | null;

export const loginAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ username: z.string().trim().min(1).max(80), password: z.string().min(1).max(256) }).parse(d))
  .handler(async ({ data }) => {
    const auth = await import("./authorization.server");
    const keys = await auth.takeLoginAttempts("admin", data.username);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { verifyPin } = await import("./crypto.server");
    const { data: row, error } = await supabaseAdmin.from("admins").select("id, username, password_hash, password_salt").eq("username", data.username).maybeSingle();
    if (error) throw new Error("Sign-in is unavailable. Please try again.");
    // Preserve existing credentials; never accept the old browser-only passcode.
    const valid = await verifyPin(data.password, row?.password_salt ?? "invalid", row?.password_hash ?? "0".repeat(64));
    // The password seeded by the first migration is public and must never work.
    const seeded = row?.password_salt === "sf-admin-salt-v1" && data.password === "paul";
    if (!row || !valid || seeded) return { ok: false as const, message: "Invalid username or password." };
    await auth.clearLoginAttempts(keys);
    await auth.startVerifiedSession("admin", row);
    return { ok: true as const, message: "Admin login success" };
  });

// Recovery requires a separately configured owner secret, never browser identity.
export const recoverAdminPassword = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    username: z.string().trim().min(1).max(80),
    recoveryKey: z.string().min(32).max(256),
    newPassword: z.string().min(12).max(256),
  }).parse(d))
  .handler(async ({ data }) => {
    const auth = await import("./authorization.server");
    await auth.takeLoginAttempts("admin-recovery", data.username);
    // The owner config binds recovery to one administrator, never an arbitrary target.
    const owner = process.env["ADMIN_RECOVERY_USERNAME"] ?? "admin";
    if (data.username !== owner) throw new Error("Recovery could not be verified.");
    const secret = process.env["ADMIN_RECOVERY_SECRET"];
    if (!secret || secret.length < 32) throw new Error("Password recovery is not configured. Add ADMIN_RECOVERY_SECRET in Project Settings → Secrets first.");
    const { verifyPin, sha256Hex, makeSalt, hashPin } = await import("./crypto.server");
    if (!await verifyPin(data.recoveryKey, "", await sha256Hex(secret))) throw new Error("Recovery could not be verified.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Each recovery key works once.
    const keyHash = await sha256Hex(`recovery:${secret}`);
    const used = await supabaseAdmin.from("activity_log").select("id").eq("action", "ADMIN_RECOVERY").eq("notes", keyHash).limit(1);
    if (used.error || used.data?.length) throw new Error("Recovery could not be verified. Set a new recovery key.");
    const { data: row, error } = await supabaseAdmin.from("admins").select("id, password_hash").eq("username", data.username).maybeSingle();
    if (error || !row) throw new Error("Recovery could not be verified.");
    const salt = `pbkdf2:${makeSalt()}`;
    const { data: recovered, error: recoveryError } = await supabaseAdmin.rpc("recover_owner_password", {
      _username: owner, _expected_hash: row.password_hash, _salt: salt,
      _hash: await hashPin(data.newPassword, salt), _key_hash: keyHash,
    });
    if (recoveryError || recovered !== true) throw new Error("Password was not changed. Please try again with a new recovery key.");
    await (await import("./session.server")).getSession().then(session => session.clear());
    return { ok: true as const };
  });

export const lookupMemberAccess = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => z.object({ code: z.string().trim().min(1).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const auth = await import("./authorization.server");
    const code = data.code.trim().toLowerCase();
    const keys = await auth.takeLoginAttempts("member", code);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member, error } = await supabaseAdmin.from("members").select("id, member_code, status, access_code").eq("access_code", code).maybeSingle();
    if (error) throw new Error("Sign-in is unavailable. Please try again.");
    if (!member || member.status === "inactive") return { ok: false as const, message: "Invalid access code." };
    await auth.clearLoginAttempts(keys);
    await auth.startVerifiedSession("member", member);
    return { ok: true as const, message: "Member login success", member: { memberId: member.id, memberCode: member.member_code } };
  });

export const lookupOutsiderAccess = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => z.object({ code: z.string().trim().min(1).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const auth = await import("./authorization.server");
    const code = data.code.trim().toUpperCase();
    // Old short codes can be guessed; the lender issues a new one.
    if (code.length < 18) return { ok: false as const, message: "Invalid access code. Ask your lender for a new one." };
    const keys = await auth.takeLoginAttempts("outsider", code);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("outsider_borrowers").select("id, name, access_code, status").eq("access_code", code).maybeSingle();
    if (error) throw new Error("Sign-in is unavailable. Please try again.");
    if (!row || row.status === "inactive") return { ok: false as const, message: "Invalid access code." };
    await auth.clearLoginAttempts(keys);
    await auth.startVerifiedSession("outsider", row);
    return { ok: true as const, message: "Borrower login success", outsider: { outsiderId: row.id, outsiderCode: row.name } };
  });

export const getCurrentUser = createServerFn({ method: "GET" }).handler(async (): Promise<CurrentUser> => {
  const { getSession } = await import("./session.server");
  const session = await getSession();
  if (!session.data.kind) return null;
  const { requireIdentity } = await import("./authorization.server");
  let identity;
  try { identity = await requireIdentity(); } catch { await session.clear(); return null; }
  if (identity.kind === "admin") return { kind: "admin", username: identity.username! };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (identity.kind === "member") {
    const { data, error } = await supabaseAdmin.from("members").select("member_code").eq("id", identity.id).single();
    if (error) throw new Error("Unable to load your account.");
    return { kind: "member", memberId: identity.id, memberCode: data.member_code };
  }
  const { data, error } = await supabaseAdmin.from("outsider_borrowers").select("name").eq("id", identity.id).single();
  if (error) throw new Error("Unable to load your account.");
  return { kind: "outsider", outsiderId: identity.id, outsiderCode: data.name };
});

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const { getSession } = await import("./session.server");
  await (await getSession()).clear();
  return { ok: true };
});

export const getOutsiderDashboard = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({}).parse(d ?? {}))
  .handler(async () => {
    const { requireIdentity } = await import("./authorization.server");
    const identity = await requireIdentity("outsider");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: borrower, error } = await supabaseAdmin.from("outsider_borrowers").select("id, name, contact, status").eq("id", identity.id).single();
    if (error) throw new Error("Unable to load your account.");
    const { data: loans, error: loansError } = await activeRead(supabaseAdmin, "outsider_loans")
      .select("id, principal, loan_date, fund_cycle_end, monthly_interest_rate, status, outsider_loan_payments(id, date, principal_paid, interest_paid, notes)")
      .eq("outsider_id", identity.id).order("loan_date", { ascending: false });
    if (loansError) throw new Error("Unable to load your loans.");
    return { borrower, loans: (loans ?? []).map(l => ({ ...l, payments: l.outsider_loan_payments ?? [] })) };
  });
