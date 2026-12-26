import { describe, expect, it } from "vitest";
import { activeRead, activeSelection, financialTables } from "../lib/financial-reads";
import { correctionInput } from "../lib/corrections";
import { computeLoanState } from "../lib/loan-math";

const id = "00000000-0000-4000-8000-000000000001";
describe("append-only corrections", () => {
  it.each(financialTables)("%s reads only effective entries", table => {
    const calls: unknown[] = [];
    const client = { from: (name: string) => { calls.push(name); return { select: (selection: string) => { calls.push(selection); return { data: [{ id: "replacement" }] }; } }; } };
    const result = activeRead(client as any, table).select("*") as any;
    expect(calls).toEqual([`active_${table}`, "*"]);
    expect(result.data).toEqual([{ id: "replacement" }]);
  });
  it("filters nested payment and loan relations while preserving existing field names", () => {
    expect(activeSelection("*, outsider_loans(*, outsider_loan_payments(*)), loan_payments(*)"))
      .toBe("*, outsider_loans:active_outsider_loans(*, outsider_loan_payments:active_outsider_loan_payments(*)), loan_payments:active_loan_payments(*)");
    expect(activeSelection("*, loans!inner(member_id)")).toBe("*, loans:active_loans!inner(member_id)");
  });
  it("requires a reason and prevents changing names, links, rates or original IDs", () => {
    expect(correctionInput.safeParse({ table: "contributions", id, reason: "", patch: { amount: 50 } }).success).toBe(false);
    for (const field of ["id", "member_id", "name", "monthly_interest_rate"]) {
      expect(correctionInput.safeParse({ table: "loans", id, reason: "Typing error", patch: { [field]: 0.1 } }).success).toBe(false);
    }
  });
  it("rejects invalid dates and fields for the selected entry type", () => {
    expect(correctionInput.safeParse({ table: "contributions", id, reason: "Typing error", patch: { date: "2026-02-30" } }).success).toBe(false);
    expect(correctionInput.safeParse({ table: "contributions", id, reason: "Typing error", patch: { principal: 100 } }).success).toBe(false);
    expect(correctionInput.safeParse({ table: "personal_loan_payments", id, reason: "Typing error", patch: { interest_paid: 1 } }).success).toBe(false);
  });
  it("accepts a positive corrected contribution without mutating its original", () => {
    const original = { table: "contributions", id, reason: "Typing error", patch: { date: "2026-12-15", amount: 150 } };
    expect(correctionInput.parse(original)).toEqual(original);
    expect(original.patch.amount).toBe(150);
  });
  it("uses only replacement payments for balances, interest and credit", () => {
    // The effective view supplies one replacement, never the voided 1,200 payment.
    const state = computeLoanState({ principal: 1000, loan_date: "2026-01-01", monthly_interest_rate: 0.1 },
      [{ date: "2026-01-15", principal_paid: 200, interest_paid: 150 }], "2026-02-01");
    expect(state.remaining).toBe(800);
    expect(state.creditBalance).toBe(0);
    expect(state.advanceInterest).toBe(70);
  });
});