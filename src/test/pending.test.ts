import { describe, expect, it } from "vitest";
import { dueCycles, pendingByMember } from "../lib/pending";

describe("pending contributions", () => {
  it("counts the 15th and month ends, inclusive", () => {
    expect(dueCycles("2027-01-15", "2027-02-28")).toBe(4);
    expect(dueCycles("2027-01-16", "2027-01-30")).toBe(0);
    expect(dueCycles("2026-12-31", "2027-01-15")).toBe(2);
  });
  it("ignores payments before the start and never goes negative", () => {
    const members = [{ id: "a", name: "A", status: "active", regular_amount: 100 }];
    const paid = [{ member_id: "a", date: "2026-12-15", amount: 500 }, { member_id: "a", date: "2027-01-15", amount: 100 }];
    expect(pendingByMember(members, paid, "2027-01-15", "2027-01-31")[0].pending).toBe(100);
    expect(pendingByMember(members, paid, "2026-12-15", "2026-12-15")[0].pending).toBe(0);
  });
});
