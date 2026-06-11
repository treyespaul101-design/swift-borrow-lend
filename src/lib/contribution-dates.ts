// Contributions are only allowed on the 15th or last day of each month.
// Returns ISO date strings (YYYY-MM-DD) with a friendly label, for prev/current/next year.

export type CycleDateOption = { value: string; label: string };

function lastDayOfMonth(year: number, monthIdx: number) {
  return new Date(year, monthIdx + 1, 0).getDate();
}
function fmt(year: number, monthIdx: number, day: number): string {
  const mm = String(monthIdx + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function cycleDatesForYear(year: number): CycleDateOption[] {
  const out: CycleDateOption[] = [];
  for (let m = 0; m < 12; m++) {
    out.push({ value: fmt(year, m, 15), label: `${MONTHS[m]} 15, ${year}` });
    const eom = lastDayOfMonth(year, m);
    out.push({ value: fmt(year, m, eom), label: `${MONTHS[m]} ${eom}, ${year}` });
  }
  return out;
}

export function cycleDateOptions(refDate: Date = new Date()): CycleDateOption[] {
  const y = refDate.getFullYear();
  return [...cycleDatesForYear(y - 1), ...cycleDatesForYear(y), ...cycleDatesForYear(y + 1)];
}

// Snap an arbitrary ISO date to the nearest cycle date (15th or last day of its month).
export function nearestCycleDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) {
    const today = new Date();
    return defaultCycleDate(today);
  }
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  const eom = lastDayOfMonth(y, m);
  if (day <= 15) {
    // pick whichever is closer: 15 of this month, or end of previous month
    if (day <= 7 && m > 0) {
      const prevEom = lastDayOfMonth(y, m - 1);
      const distPrev = day + (prevEom - prevEom); // simple — just compare
      const distNow = 15 - day;
      return distPrev < distNow ? fmt(y, m - 1, prevEom) : fmt(y, m, 15);
    }
    return fmt(y, m, 15);
  }
  // day > 15: choose 15 or end-of-month, whichever closer
  return eom - day <= day - 15 ? fmt(y, m, eom) : fmt(y, m, 15);
}

export function defaultCycleDate(today: Date = new Date()): string {
  const y = today.getFullYear();
  const m = today.getMonth();
  const day = today.getDate();
  const eom = lastDayOfMonth(y, m);
  if (day <= 15) return fmt(y, m, 15);
  return fmt(y, m, eom);
}

export function isCycleDate(iso: string): boolean {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  const day = d.getDate();
  if (day === 15) return true;
  const eom = lastDayOfMonth(d.getFullYear(), d.getMonth());
  return day === eom;
}
