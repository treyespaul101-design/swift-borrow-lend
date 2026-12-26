import { cycleDatesForYear } from "./contribution-dates";

/** Collection dates (15th and month end) from `start` through `today`, both included. */
export function dueCycles(start: string, today: string): number {
  let n = 0;
  for (let y = Number(start.slice(0, 4)); y <= Number(today.slice(0, 4)); y++)
    n += cycleDatesForYear(y).filter((c) => c.value >= start && c.value <= today).length;
  return n;
}

export function pendingByMember(members: any[], contributions: any[], start: string, today: string) {
  const cycles = dueCycles(start, today);
  return members
    .filter((m) => m.status === "active")
    .map((m) => {
      const expected = cycles * Number(m.regular_amount || 0);
      const paid = contributions
        .filter((c) => c.member_id === m.id && c.date >= start)
        .reduce((s, c) => s + Number(c.amount || 0), 0);
      return { id: m.id as string, name: m.name as string, expected, paid, pending: Math.max(0, expected - paid) };
    });
}
