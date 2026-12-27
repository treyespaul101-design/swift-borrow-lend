import { useEffect, useRef, type ReactNode } from "react";
import { computeLoanState } from "@/lib/loan-math";
import { formatDate, peso } from "@/lib/format";

/** A loan that shows its key figures first and opens for the details. */
export function LoanBox({ loan, payments, children }: { loan: any; payments: any[]; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const st = computeLoanState(loan, payments ?? []);
  const owing = st.remaining > 0 || st.interestDue > 0;

  // Printed statements include every loan's details.
  useEffect(() => {
    const open = () => { if (ref.current) ref.current.open = true; };
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);

  return (
    <details ref={ref} className="rounded-lg border border-border bg-card">
      <summary className="grid min-h-11 cursor-pointer grid-cols-2 gap-2 p-3 text-sm sm:grid-cols-4">
        <span><span className="block text-xs text-muted-foreground">▸ Loan · {formatDate(loan.loan_date)}</span><b>{peso(Number(loan.principal))}</b></span>
        <span><span className="block text-xs text-muted-foreground">Balance</span><b>{peso(st.remaining)}</b></span>
        <span><span className="block text-xs text-muted-foreground">Interest due</span><b className={st.interestDue > 0 ? "text-destructive" : ""}>{peso(st.interestDue)}</b></span>
        <span><span className="block text-xs text-muted-foreground">Status</span><b>{owing ? "Unpaid" : "Paid"}</b></span>
      </summary>
      <div className="p-2">{children}</div>
    </details>
  );
}

/** Unpaid loans first, newest first. */
export function sortLoans<T extends { status?: string; loan_date: string }>(loans: T[]) {
  return [...loans].sort((a, b) =>
    Number(a.status === "paid") - Number(b.status === "paid") || String(b.loan_date).localeCompare(String(a.loan_date)));
}
