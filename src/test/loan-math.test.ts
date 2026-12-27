import { describe, expect, it } from "vitest";
import { computeLoanState, isOverdue, nextInterestDate } from "../lib/loan-math";

const loan = { principal: 1000, loan_date: "2026-01-01", monthly_interest_rate: 0.1 };

describe("loan math", () => {
  it("payments do not restart the interest clock", () => {
    expect(computeLoanState(loan, [{ date: "2026-01-20", principal_paid: 1 }], "2026-02-05").interestDue).toBe(99.9);
  });
  it("keeps advance interest and overpayment credit", () => {
    expect(computeLoanState(loan, [{ date: "2026-01-10", interest_paid: 150 }], "2026-02-01").advanceInterest).toBe(50);
    expect(computeLoanState(loan, [{ date: "2026-01-15", principal_paid: 1200 }], "2026-03-01").creditBalance).toBe(200);
  });
  it("handles month ends", () => {
    expect(nextInterestDate("2026-01-31", "2026-02-01")).toBe("2026-02-28");
    expect(nextInterestDate("2026-01-31", "2026-02-28")).toBe("2026-03-31");
  });
});

describe("overdue", () => {
  const l = { principal: 1000, loan_date: "2026-01-01", monthly_interest_rate: 0.1, status: "active" };
  it("starts the day after unpaid interest falls due, or after the cycle ends", () => {
    expect(isOverdue(l, [], "2026-02-01")).toBe(false);
    expect(isOverdue(l, [], "2026-02-02")).toBe(true);
    expect(isOverdue(l, [{ date: "2026-02-01", interest_paid: 100 }], "2026-02-02")).toBe(false);
    expect(isOverdue({ ...l, fund_cycle_end: "2026-01-20" }, [], "2026-01-21")).toBe(true);
    expect(isOverdue({ ...l, status: "paid" }, [], "2026-03-01")).toBe(false);
  });
});
