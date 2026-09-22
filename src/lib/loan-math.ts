// Shared loan interest/advance-credit math.
//
// Fixes the bug where a principal payment made after an interest payment
// caused the "Advance Interest Credit" bucket to inflate. We now walk
// payments chronologically and track three buckets independently:
//
//   - remaining principal
//   - interestOwed (accrued but not yet paid)
//   - advance (interest overpayment credited to future cycles)
//
// Rules (matches the spec):
//   • Interest accrues on the CURRENT remaining principal between events.
//   • Interest payments first pay down interestOwed; the excess -> advance.
//   • Principal payments only reduce remaining balance. They never move
//     money into or out of the advance bucket, and they never look like
//     interest.
//   • Advance credit is consumed against newly accrued interest between
//     events before that interest is added to interestOwed.

export function monthsElapsed(from: string | Date, to: string | Date) {
  const a = typeof from === "string" ? new Date(from) : from;
  const b = typeof to === "string" ? new Date(to) : to;
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}

export function nextInterestDate(loanDate: string, asOf: Date | string = new Date()) {
  const a = new Date(loanDate);
  const me = monthsElapsed(loanDate, asOf);
  const next = new Date(a);
  next.setMonth(a.getMonth() + me + 1);
  return next.toISOString().slice(0, 10);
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

function toISO(d: Date | string) {
  return typeof d === "string" ? d : d.toISOString().slice(0, 10);
}

export function computeLoanState(
  loan: LoanLike,
  payments: PaymentLike[],
  asOf: Date | string = new Date(),
): LoanState {
  const rate = Number(loan.monthly_interest_rate ?? 0.05);
  const asOfISO = toISO(asOf);
  const sorted = [...(payments ?? [])].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );

  let rem = Number(loan.principal);
  let interestOwed = 0;
  let advance = 0;
  let credit = 0;
  let principalPaidTotal = 0;
  let interestPaidTotal = 0;
  let last = loan.loan_date;

  const events: Array<PaymentLike & { _sentinel?: boolean }> = [
    ...sorted,
    { date: asOfISO, principal_paid: 0, interest_paid: 0, _sentinel: true },
  ];

  for (const ev of events) {
    const months = monthsElapsed(last, ev.date);
    if (months > 0 && rem > 0) {
      let newAccrual = months * rem * rate;
      if (advance > 0 && newAccrual > 0) {
        const use = Math.min(advance, newAccrual);
        advance -= use;
        newAccrual -= use;
      }
      if (newAccrual > 0) interestOwed += newAccrual;
    }
    last = ev.date;
    if (ev._sentinel) break;

    let ip = Number(ev.interest_paid || 0);
    if (ip > 0) {
      interestPaidTotal += ip;
      const pay = Math.min(ip, interestOwed);
      interestOwed -= pay;
      ip -= pay;
      if (ip > 0) advance += ip; // only true excess interest -> advance
    }
    const pp = Number(ev.principal_paid || 0);
    if (pp > 0) {
      principalPaidTotal += pp;
      const applied = Math.min(pp, rem);
      const overpayment = pp - applied;
      rem -= applied;
      if (overpayment > 0) credit += overpayment;
    }
  }

  return {
    remaining: rem,
    principalPaid: principalPaidTotal,
    interestPaid: interestPaidTotal,
    interestDue: interestOwed,
    advanceInterest: advance,
    creditBalance: credit,
  };
}
