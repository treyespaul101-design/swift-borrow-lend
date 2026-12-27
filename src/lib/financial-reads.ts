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
        readAllPages(target.select(activeSelection(selection), options as Parameters<typeof target.select>[1]));
      return Reflect.get(target, property, receiver);
    },
  });
}

const PAGE = 1000;

/** The API returns at most 1,000 rows per request, so fetch every page before totalling. */
function readAllPages<Q>(query: Q): Q {
  const q = query as any;
  if (typeof q?.range !== "function") return query;
  const run = q.then.bind(q);
  q.then = (resolve: any, reject: any) =>
    (async () => {
      if (q.url.searchParams.has("limit")) return run((r: any) => r);
      q.order("id"); // stable order, so pages never overlap
      const rows: unknown[] = [];
      for (let from = 0; ; from += PAGE) {
        q.range(from, from + PAGE - 1);
        const result = await run((r: any) => r);
        if (result.error || !Array.isArray(result.data)) return result;
        rows.push(...result.data);
        if (result.data.length < PAGE) return { ...result, data: rows };
      }
    })().then(resolve, reject);
  return query;
}
