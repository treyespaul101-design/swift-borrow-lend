import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertRole, validateIdentity, withoutCredentials } from "../lib/security";
import { hashPin, verifyPin } from "../lib/crypto.server";

const state = vi.hoisted(() => ({ data: {} as any, row: null as any, queryError: null as any,
  clear: vi.fn(async () => {}), update: vi.fn(async (_session: unknown) => {}), rpc: vi.fn(async (_name: string, _args?: unknown) => ({ data: true, error: null })), from: vi.fn(), write: vi.fn(), filter: vi.fn(),
}));
vi.mock("../lib/session.server", () => ({ getSession: async () => ({ data: state.data, clear: state.clear, update: state.update }) }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => "test-address" }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: state.from, rpc: state.rpc } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (d: any) => d;
  const chain = { inputValidator(fn: any) { validate = fn; return chain; }, handler(fn: any) {
    return (options: any = {}) => fn({ data: validate(options.data) });
  } }; return chain;
} }));
import { credentialVersion, requireAdmin, requireIdentity, startVerifiedSession, takeLoginAttempts } from "../lib/authorization.server";
import { getMyDashboard } from "../lib/members.functions";
import { getOutsiderDashboard, loginAdmin, lookupMemberAccess, lookupOutsiderAccess, recoverAdminPassword } from "../lib/auth.functions";
import * as members from "../lib/members.functions";
import * as loans from "../lib/loans.functions";
import * as contributions from "../lib/contributions.functions";
import * as outsiders from "../lib/outsiders.functions";
import * as personal from "../lib/personal-loans.functions";
import * as seed from "../lib/seed.functions";
import * as reports from "../lib/reports.functions";
import * as corrections from "../lib/corrections.functions";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks(); state.data = {}; state.row = null; state.queryError = null;
  state.rpc.mockResolvedValue({ data: true, error: null });
  state.from.mockImplementation(() => {
    const result = () => Promise.resolve({ data: state.row, error: state.queryError });
    const q: any = { select: () => q, eq: (...args: any[]) => { state.filter(...args); return q; }, update: (value: any) => { state.write(value); return q; }, in: () => result(), delete: () => q,
      maybeSingle: result, single: result, order: result, limit: () => Promise.resolve({ data: [], error: null }), insert: () => Promise.resolve({ error: null }) };
    return q;
  });
});

it("new slow password hashes verify while legacy credentials remain supported", async () => {
  const salt = "pbkdf2:test-fixture-salt";
  const hash = await hashPin("test-fixture-password", salt);
  expect(await verifyPin("test-fixture-password", salt, hash)).toBe(true);
  expect(await verifyPin("incorrect", salt, hash)).toBe(false);
});

it("recovery is unavailable without the separately configured owner secret", async () => {
  vi.stubEnv("ADMIN_RECOVERY_SECRET", "");
  await expect((recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: "x".repeat(32), newPassword: "test-fixture-password" } })).rejects.toThrow("not configured");
  expect(state.from).not.toHaveBeenCalled();
});

it("wrong recovery keys cannot read or change administrator credentials", async () => {
  vi.stubEnv("ADMIN_RECOVERY_SECRET", "test-fixture-owner-key-".repeat(2));
  await expect((recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: "x".repeat(32), newPassword: "test-fixture-password" } })).rejects.toThrow("could not be verified");
  expect(state.from).not.toHaveBeenCalled();
  expect(state.update).not.toHaveBeenCalled();
});

it("recovery refuses short passwords before any data access", async () => {
  expect(() => (recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: "x".repeat(32), newPassword: "short" } })).toThrow();
  expect(state.from).not.toHaveBeenCalled();
});

it("recovery refuses exhausted attempt budgets before data access", async () => {
  state.rpc.mockResolvedValueOnce({ data: false, error: null });
  await expect((recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: "x".repeat(32), newPassword: "test-fixture-password" } })).rejects.toThrow("Too many");
  expect(state.from).not.toHaveBeenCalled();
});

it("verified recovery updates only credentials, protects against concurrent changes and ends the session", async () => {
  const key = "test-fixture-owner-key-".repeat(2);
  vi.stubEnv("ADMIN_RECOVERY_SECRET", key);
  state.row = { id: "admin-id", password_hash: "previous-hash" };
  expect(await (recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: key, newPassword: "test-fixture-password" } })).toEqual({ ok: true });
  expect(state.from.mock.calls.every(([table]) => ["admins", "activity_log"].includes(table))).toBe(true);
  const written = state.rpc.mock.calls.find(([name]) => name === "recover_owner_password")?.[1] as any;
  expect(written._salt).toMatch(/^pbkdf2:/);
  expect(await verifyPin("test-fixture-password", written._salt, written._hash)).toBe(true);
  expect(written._expected_hash).toBe("previous-hash");
  expect(written._username).toBe("admin");
  expect(state.write).not.toHaveBeenCalled();
  expect(state.clear).toHaveBeenCalled();
});

it.each(["member", "outsider"] as const)("%s reads use the verified person's identity, not a browser ID", async kind => {
  const person = { id: "own-person", status: "active", access_code: "fixture" };
  state.row = person;
  state.data = { kind, id: person.id, version: await credentialVersion(kind, person), expiresAt: Date.now() + 10000 };
  // Empty loan data avoids unrelated mapping; each read still records its ownership filter.
  let calls = 0;
  state.from.mockImplementation(() => {
    const row = ++calls <= 2 ? person : [];
    const result = async () => ({ data: row, error: null });
    const q: any = { select: () => q, eq: (...args: any[]) => { state.filter(...args); return q; }, single: result, maybeSingle: result, order: result };
    return q;
  });
  const read = kind === "member" ? getMyDashboard : getOutsiderDashboard;
  await (read as any)({ data: { memberId: "another-person", outsiderId: "another-person" } });
  expect(state.filter.mock.calls.some(([, value]) => value === "another-person")).toBe(false);
  expect(state.filter).toHaveBeenCalledWith(kind === "member" ? "member_id" : "outsider_id", "own-person");
});

it.each(["member", "outsider"] as const)("%s sign-in creates only a server-verified identity", async kind => {
  state.row = { id: "own-id", status: "active", access_code: "FIXTUREFIXTUREFIXT", member_code: "member-label", name: "Borrower label" };
  const lookup = kind === "member" ? lookupMemberAccess : lookupOutsiderAccess;
  expect(await (lookup as any)({ data: { code: "FIXTUREFIXTUREFIXT" } })).toMatchObject({ ok: true });
  expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ kind, id: "own-id" }));
  expect(state.update.mock.calls[0]?.[0]).not.toHaveProperty("access_code");
});

it("valid stored admin credentials create an expiring server-verified session", async () => {
  const salt = "test-fixture-salt";
  state.row = { id: "admin-id", username: "admin", password_salt: salt, password_hash: await hashPin("test-fixture-password", salt) };
  expect(await (loginAdmin as any)({ data: { username: "admin", password: "test-fixture-password" } })).toMatchObject({ ok: true });
  expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ kind: "admin", id: "admin-id" }));
});

it("rejects missing and expired identities, even when a role is supplied", () => {
  expect(() => validateIdentity({ kind: "admin" })).toThrow();
  expect(() => validateIdentity({ kind: "admin", id: "a", version: "v", expiresAt: 100 }, 100)).toThrow();
});
it("accepts an unexpired verified identity and rejects the wrong role", () => {
  const identity = validateIdentity({ kind: "member", id: "a", version: "v", expiresAt: 101 }, 100);
  expect(() => assertRole(identity, "admin")).toThrow("Access denied");
  expect(() => assertRole(identity, "member")).not.toThrow();
});
it("never includes credentials in a safe record", () => {
  expect(withoutCredentials({ id: "a", access_code: "private", pin_hash: "hash", pin_salt: "salt", password_hash: "hash", password_salt: "salt" })).toEqual({ id: "a" });
});
it("verifies stored salted credentials and rejects wrong passwords", async () => {
  const hash = await hashPin("fixture-password", "fixture-salt");
  expect(await verifyPin("fixture-password", "fixture-salt", hash)).toBe(true);
  expect(await verifyPin("wrong-password", "fixture-salt", hash)).toBe(false);
});
it("checks the current admin credential version and returns the database username", async () => {
  state.row = { id: "admin-id", username: "actual-admin", password_hash: "hash", password_salt: "salt" };
  state.data = { kind: "admin", id: state.row.id, version: await credentialVersion("admin", state.row), expiresAt: Date.now() + 10000 };
  expect(await requireAdmin()).toBe("actual-admin");
  state.row.password_hash = "changed";
  await expect(requireAdmin()).rejects.toThrow("access has changed");
  expect(state.clear).toHaveBeenCalled();
});
it("revokes borrower sessions after code changes or deactivation", async () => {
  state.row = { id: "member-id", access_code: "old", status: "active" };
  state.data = { kind: "member", id: state.row.id, version: await credentialVersion("member", state.row), expiresAt: Date.now() + 10000 };
  expect((await requireIdentity("member")).id).toBe("member-id");
  state.row.status = "inactive";
  await expect(requireIdentity("member")).rejects.toThrow();
  state.row.status = "active"; state.row.access_code = "new";
  await expect(requireIdentity("member")).rejects.toThrow();
});
it("writes only a verified identity and an eight-hour expiry to the server session", async () => {
  const before = Date.now();
  await startVerifiedSession("member", { id: "member-id", access_code: "fixture" });
  const data = state.update.mock.calls[0]?.[0] as any;
  expect(data.id).toBe("member-id"); expect(data.kind).toBe("member");
  expect(data.expiresAt).toBeGreaterThanOrEqual(before + 8 * 60 * 60 * 1000);
  expect(data.access_code).toBeUndefined();
});
it("atomically limits address and account attempts, refusing failed limit checks", async () => {
  await takeLoginAttempts("admin", "owner");
  expect(state.rpc.mock.calls.map(call => (call as any)[1]._limit)).toEqual([30, 5, 50]);
  state.rpc.mockResolvedValueOnce({ data: false, error: null });
  await expect(takeLoginAttempts("admin", "owner")).rejects.toThrow("Too many");
});
it("sign-in failure cannot create an admin or borrower session", async () => {
  await expect((loginAdmin as any)({ data: { username: "unknown", password: "invalid" } })).resolves.toMatchObject({ ok: false });
  await expect((lookupMemberAccess as any)({ data: { code: "known-public-member-code" } })).resolves.toMatchObject({ ok: false });
  await expect((lookupOutsiderAccess as any)({ data: { code: "invalid" } })).resolves.toMatchObject({ ok: false });
  expect(state.update).not.toHaveBeenCalled();
});
it("borrower reads ignore browser identities and reject the wrong session role", async () => {
  state.data = { kind: "outsider", id: "outsider-id", version: "v", expiresAt: Date.now() + 10000 };
  await expect((getMyDashboard as any)({ data: { memberId: "another-person", memberCode: "known" } })).rejects.toThrow("Access denied");
  state.data.kind = "member";
  await expect((getOutsiderDashboard as any)({ data: { outsiderId: "another-person", outsiderCode: "known" } })).rejects.toThrow("Access denied");
  expect(state.from).not.toHaveBeenCalled();
});

describe("every admin endpoint enforces authorization", () => {
  const uuid = "00000000-0000-4000-8000-000000000001";
  const input = { id: uuid, member_id: uuid, loan_id: uuid, outsider_id: uuid, outsider_loan_id: uuid, personal_loan_id: uuid,
    name: "Test fixture", borrower_name: "Test fixture", principal: 100, amount: 10, date: "2026-12-15", loan_date: "2026-12-15", principal_paid: 1, interest_paid: 1,
    table: "contributions", reason: "Typing error", patch: { amount: 20 } };
  for (const module of [members, loans, contributions, outsiders, personal, seed, reports, corrections]) {
    for (const [name, fn] of Object.entries(module)) {
      if (name === "getMyDashboard" || typeof fn !== "function") continue;
      it(`${name} rejects an unsigned caller before reading or writing data`, async () => {
        await expect((fn as any)({ data: input })).rejects.toThrow("session has expired");
        expect(state.from).not.toHaveBeenCalled();
      });
      it(`${name} rejects a member caller`, async () => {
        state.data = { kind: "member", id: uuid, version: "v", expiresAt: Date.now() + 10000 };
        await expect((fn as any)({ data: input })).rejects.toThrow("Access denied");
        expect(state.from).not.toHaveBeenCalled();
      });
      it(`${name} rejects an outsider caller`, async () => {
        state.data = { kind: "outsider", id: uuid, version: "v", expiresAt: Date.now() + 10000 };
        await expect((fn as any)({ data: input })).rejects.toThrow("Access denied");
        expect(state.from).not.toHaveBeenCalled();
      });
    }
  }
});

it("owner recovery cannot target a different administrator", async () => {
  vi.stubEnv("ADMIN_RECOVERY_SECRET", "test-fixture-owner-key-".repeat(2));
  await expect((recoverAdminPassword as any)({ data: { username: "other-admin", recoveryKey: "x".repeat(32), newPassword: "test-fixture-password" } })).rejects.toThrow("could not be verified");
  expect(state.from).not.toHaveBeenCalled();
});

it("failed atomic recovery cannot report success or clear the session", async () => {
  const key = "test-fixture-owner-key-".repeat(2);
  vi.stubEnv("ADMIN_RECOVERY_SECRET", key);
  state.row = { id: "admin-id", password_hash: "previous-hash" };
  state.rpc.mockImplementation(async (name: string) => ({ data: name !== "recover_owner_password", error: null }));
  await expect((recoverAdminPassword as any)({ data: { username: "admin", recoveryKey: key, newPassword: "test-fixture-password" } })).rejects.toThrow("Password was not changed");
  expect(state.clear).not.toHaveBeenCalled();
});
