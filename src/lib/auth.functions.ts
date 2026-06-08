import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CurrentUser =
  | { kind: "member"; memberId: string; name: string; memberCode: string; pinIsTemporary: boolean }
  | { kind: "admin"; username: string }
  | null;

export const getCurrentUser = createServerFn({ method: "GET" }).handler(async (): Promise<CurrentUser> => {
  const { getSession } = await import("./session.server");
  const session = await getSession();
  const data = session.data as Record<string, unknown>;
  if (!data || !data.kind) return null;
  if (data.kind === "admin") return { kind: "admin", username: data.username as string };
  if (data.kind === "member") {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: m } = await supabaseAdmin
      .from("members")
      .select("id, name, member_code, pin_is_temporary")
      .eq("id", data.memberId as string)
      .maybeSingle();
    if (!m) {
      await session.clear();
      return null;
    }
    return {
      kind: "member",
      memberId: m.id,
      name: m.name,
      memberCode: m.member_code,
      pinIsTemporary: m.pin_is_temporary,
    };
  }
  return null;
});

export const loginMember = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; pin: string }) =>
    z.object({ code: z.string().min(1).max(40), pin: z.string().regex(/^\d{4}$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getSession } = await import("./session.server");
    const { verifyPin } = await import("./crypto.server");

    const code = data.code.trim().toUpperCase();
    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id, name, member_code, pin_hash, pin_salt, pin_is_temporary, status")
      .eq("member_code", code)
      .maybeSingle();

    if (!member) throw new Error("Invalid member code or PIN");
    if (member.status === "inactive") throw new Error("Account is inactive. Contact admin.");

    let ok = false;
    if (member.pin_is_temporary) {
      ok = data.pin === "0000";
    } else {
      ok = await verifyPin(data.pin, member.pin_salt, member.pin_hash);
    }
    if (!ok) throw new Error("Invalid member code or PIN");

    const session = await getSession();
    await session.update({ kind: "member", memberId: member.id });
    await supabaseAdmin.from("members").update({ last_login: new Date().toISOString() }).eq("id", member.id);
    const user: CurrentUser = {
      kind: "member",
      memberId: member.id,
      name: member.name,
      memberCode: member.member_code,
      pinIsTemporary: member.pin_is_temporary,
    };
    return { requirePinSetup: member.pin_is_temporary, user };
  });

export const loginAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: { username: string; password: string }) =>
    z.object({ username: z.string().min(1).max(60), password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getSession } = await import("./session.server");
    const { sha256Hex } = await import("./crypto.server");

    const { data: admin } = await supabaseAdmin
      .from("admins")
      .select("username, password_hash, password_salt")
      .eq("username", data.username.trim().toLowerCase())
      .maybeSingle();
    if (!admin) throw new Error("Invalid admin credentials");

    const hash = await sha256Hex(admin.password_salt + data.password);
    if (hash !== admin.password_hash) throw new Error("Invalid admin credentials");

    const session = await getSession();
    await session.update({ kind: "admin", username: admin.username });
    const user: CurrentUser = { kind: "admin", username: admin.username };
    return { ok: true, user };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const { getSession } = await import("./session.server");
  const session = await getSession();
  await session.clear();
  return { ok: true };
});

export const setMyPin = createServerFn({ method: "POST" })
  .inputValidator((d: { pin: string }) =>
    z.object({ pin: z.string().regex(/^\d{4}$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getSession } = await import("./session.server");
    const { hashPin, makeSalt } = await import("./crypto.server");

    const session = await getSession();
    const s = session.data as Record<string, unknown>;
    if (!s || s.kind !== "member") throw new Error("Not signed in");

    if (data.pin === "0000") throw new Error("PIN cannot be 0000");

    const salt = makeSalt();
    const hash = await hashPin(data.pin, salt);
    await supabaseAdmin
      .from("members")
      .update({ pin_hash: hash, pin_salt: salt, pin_is_temporary: false })
      .eq("id", s.memberId as string);
    return { ok: true };
  });
