import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const financialTables = ["contributions", "loans", "loan_payments", "outsider_loans", "outsider_loan_payments", "personal_loans", "personal_loan_payments"] as const;
export type FinancialTable = typeof financialTables[number];

/** Keep embedded relation names stable while filtering every financial level. */
export function activeSelection(selection: string) {
  return selection.replace(/\b(contributions|loans|loan_payments|outsider_loans|outsider_loan_payments|personal_loans|personal_loan_payments)(?=\s*[!(])/g,
    table => `${table}:active_${table}`);
}

/** Reads only. Writes continue to the original append-only financial tables. */
export function activeRead<T extends keyof Database["public"]["Tables"]>(client: SupabaseClient<Database>, table: T) {
  const name = financialTables.includes(table as FinancialTable) ? `active_${table}` : table;
  const query = client.from(name as T);
  return new Proxy(query, {
    get(target, property, receiver) {
      if (property === "select") return (selection = "*", options?: unknown) =>
        target.select(activeSelection(selection), options as Parameters<typeof target.select>[1]);
      return Reflect.get(target, property, receiver);
    },
  });
}