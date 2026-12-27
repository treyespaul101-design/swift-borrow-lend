// Shared loan interest/advance-credit math.
//
// Interest is charged on each monthly anniversary of the loan date, on the
// principal still unpaid at that point. Payments never restart the clock.
// For short months the anniversary is the month's last day (Jan 31 -> Feb 28).
//
//   - Interest payments clear interestDue first; the excess becomes advance.
//   - Principal payments only reduce principal; overpayment becomes credit.
//   - Advance is used against new interest before it is added to interestDue.

/** Calendar date (YYYY-MM-DD). A Date is read in Philippine time. */
function toISO(d: Date | string) {
  if (typeof d === "string") return d.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Adds months to the original date, clamping to the end of short months. */
function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function monthsElapsed(from: string | Date, to: string | Date) {
  const a = toISO(from);
  const b = toISO(to);
  let m =
    (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 +
    (Number(b.slice(5, 7)) - Number(a.slice(5, 7)));
  if (m > 0 && addMonths(a, m) > b) m -= 1;
  return Math.max(0, m);
}

export function nextInterestDate(loanDate: string, asOf: Date | string = new Date()) {
  return addMonths(toISO(loanDate), monthsElapsed(loanDate, asOf) + 1);
}

export type LoanLike = {
  principal: number | string;
  loan_date: string;
  monthly_interest_rate?: number | string | null;
};
export type PaymentLike = {
  date: string;
  principal_paid?: number | string | null;
  interest_paid?: number | string | null;
};

export type LoanState = {
  remaining: number;
  principalPaid: number;
  interestPaid: number;
  interestDue: number;
  advanceInterest: number;
  /**
   * Principal paid beyond the remaining balance. Tracked for manual
   * settlement only — never auto-applied to interest or future loans.
   */
  creditBalance: number;
};

const cents = (n: number) => Math.round(n * 100) / 100;

export function computeLoanState(
  loan: LoanLike,
  payments: PaymentLike[],
  asOf: Date | string = new Date(),
): LoanState {
  const rate = Number(loan.monthly_interest_rate ?? 0.05);
  const start = toISO(loan.loan_date);
  const sorted = [...(payments ?? [])].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );

  let rem = Number(loan.principal);
  let interestOwed = 0;
  let advance = 0;
  let credit = 0;
  let principalPaidTotal = 0;
  let interestPaidTotal = 0;
  let month = 1;

  const accrueThrough = (date: string) => {
    while (addMonths(start, month) <= date) {
      let accrual = cents(rem * rate);
      const use = Math.min(advance, accrual);
      advance = cents(advance - use);
      accrual = cents(accrual - use);
      interestOwed = cents(interestOwed + accrual);
      month += 1;
    }
  };

  for (const ev of sorted) {
    accrueThrough(toISO(ev.date));

    const ip = Number(ev.interest_paid || 0);
    if (ip > 0) {
      interestPaidTotal = cents(interestPaidTotal + ip);
      const pay = Math.min(ip, interestOwed);
      interestOwed = cents(interestOwed - pay);
      advance = cents(advance + ip - pay);
    }
    const pp = Number(ev.principal_paid || 0);
    if (pp > 0) {
      principalPaidTotal = cents(principalPaidTotal + pp);
      const applied = Math.min(pp, rem);
      rem = cents(rem - applied);
      credit = cents(credit + pp - applied);
    }
  }
  accrueThrough(toISO(asOf));

  return {
    remaining: rem,
    principalPaid: principalPaidTotal,
    interestPaid: interestPaidTotal,
    interestDue: interestOwed,
    advanceInterest: advance,
    creditBalance: credit,
  };
}

/**
 * Overdue: still owing, and either interest that fell due before today is unpaid,
 * or the loan's cycle end date has passed.
 */
export function isOverdue(
  loan: LoanLike & { status?: string | null; fund_cycle_end?: string | null },
  payments: PaymentLike[],
  asOf: Date | string = new Date(),
) {
  if (loan.status === "paid") return false;
  const today = toISO(asOf);
  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  const st = computeLoanState(loan, payments, yesterday);
  if (st.remaining <= 0 && st.interestDue <= 0) return false;
  return st.interestDue > 0 || Boolean(loan.fund_cycle_end && loan.fund_cycle_end < today);
}
