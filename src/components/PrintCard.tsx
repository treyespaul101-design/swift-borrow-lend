import { useEffect } from "react";
import { formatDate, todayPH } from "@/lib/format";

/** Closed sections are opened first, so the printout has every record. */
const openAll = () => document.querySelectorAll("details").forEach((d) => { d.open = true; });

export function PrintCard() {
  useEffect(() => {
    window.addEventListener("beforeprint", openAll);
    return () => window.removeEventListener("beforeprint", openAll);
  }, []);
  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
        <div>
          <p className="font-semibold">Print statement</p>
          <p className="text-sm text-muted-foreground">Includes all your records. You can also save it as a PDF.</p>
        </div>
        <button type="button" onClick={() => { openAll(); window.print(); }} className="h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Print</button>
      </div>
      <p className="hidden text-xs print:block">Statement printed {formatDate(todayPH())}</p>
    </>
  );
}
