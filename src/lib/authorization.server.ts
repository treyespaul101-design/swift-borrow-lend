import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getSession } from "./session.server";
import { sha256Hex } from "./crypto.server";
import { assertRole, validateIdentity } from "./security";

export async function credentialVersion(kind: "admin" | "member" | "outsider", row: any) {
  return sha256Hex(kind === "admin" ? `${row.password_salt}:${row.password_hash}` : String(row.access_code));
}

export async function requireIdentity(kind?: "admin" | "member" | "outsider") {
  const session = await getSession();
  const identity = validateIdentity(session.data);
  if (kind) assertRole(identity, kind);
  const table = identity.kind === "admin" ? "admins" : identity.kind === "member" ? "members" : "outsider_borrowers";
  const columns = identity.kind === "admin" ? "id, username, password_hash, password_salt" : "id, status, access_code";
  const { data: row, error } = await supabaseAdmin.from(table).select(columns).eq("id", identity.id).maybeSingle();
  if (error) throw new Error("Unable to verify your session. Please try again.");
  if (!row || (row as any).status === "inactive" || await credentialVersion(identity.kind, row) !== identity.version) {
    await session.clear();
    throw new Error("Your access has changed. Please sign in again.");
  }
  return { ...identity, username: (row as any).username as string | undefined };
}

export async function requireAdmin() {
  return (await requireIdentity("admin")).username!;
}

export async function startVerifiedSession(kind: "admin" | "member" | "outsider", row: any) {
  const session = await getSession();
  await session.clear();
  await session.update({ kind, id: row.id, version: await credentialVersion(kind, row), expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
}

export async function takeLoginAttempts(kind: string, identifier: string) {
  const address = getRequestHeader("cf-connecting-ip") ?? "none";
  const person = await sha256Hex(`${kind}:${identifier.toLowerCase()}`);
  const keys = [`address:${address}`, `person:${person}:${address}`, `person:${person}`];
  for (const [index, key] of keys.entries()) {
    const { data, error } = await supabaseAdmin.rpc("take_sign_in_attempt", {
      _key: key, _limit: [30, 5, 50][index]!, _window_seconds: index < 2 ? 900 : 3600,
    });
    if (error || data !== true) throw new Error("Too many sign-in attempts. Please try again later.");
  }
  return keys;
}

export async function clearLoginAttempts(keys: string[]) {
  const { error } = await supabaseAdmin.from("sign_in_attempts").delete().in("key", keys.slice(1));
  const { error: budgetError } = await supabaseAdmin.rpc("return_sign_in_attempt", { _key: keys[0]! });
  if (error || budgetError) throw new Error("Unable to complete sign-in. Please try again.");
}
