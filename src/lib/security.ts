export type VerifiedIdentity = { kind: "admin" | "member" | "outsider"; id: string; version: string; expiresAt: number };

export function validateIdentity(data: Partial<VerifiedIdentity>, now = Date.now()): VerifiedIdentity {
  if (!data.id || !data.version || !data.expiresAt || data.expiresAt <= now ||
      !["admin", "member", "outsider"].includes(data.kind ?? "")) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  return data as VerifiedIdentity;
}

export function assertRole(identity: VerifiedIdentity, kind: VerifiedIdentity["kind"]) {
  if (identity.kind !== kind) throw new Error("Access denied.");
}

export function withoutCredentials<T extends Record<string, unknown>>(row: T) {
  const { access_code, pin_hash, pin_salt, password_hash, password_salt, ...safe } = row;
  return safe;
}
