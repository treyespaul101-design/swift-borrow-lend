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
        readAllPages(
          target.select(activeSelection(selection), options as Parameters<typeof target.select>[1]),
          currentYearFilters(table, selection),
          client,
        );
      return Reflect.get(target, property, receiver);
    },
  });
}

const PAGE = 1000;

/** The API returns at most 1,000 rows per request, so fetch every page before totalling. */
function readAllPages<Q>(query: Q, filters: string[], client: any): Q {
  const q = query as any;
  if (typeof q?.range !== "function") return query;
  const run = q.then.bind(q);
  q.then = (resolve: any, reject: any) =>
    (async () => {
      // Records from closed years stay stored but leave the live screens.
      const closed = filters.length ? await lastCloseAt(client) : "";
      if (closed) for (const column of filters) q.gt(column, closed);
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

/** When each record was entered: the table itself and any financial records embedded directly in it.
 *  Entries made after a year close belong to the new year, whatever date they carry. */
export function currentYearFilters(table: string, selection: string): string[] {
  const isFinancial = (t: string) => financialTables.includes(t as FinancialTable);
  const filters = isFinancial(table) ? ["created_at"] : [];
  let depth = 0;
  for (const m of selection.matchAll(/[()]|\b([a-z_]+)(?=\s*[!(])/g)) {
    if (m[0] === "(") depth++;
    else if (m[0] === ")") depth--;
    else if (depth === 0 && isFinancial(m[1])) filters.push(`${m[1]}.created_at`);
  }
  return filters;
}

/** The moment the latest year was closed, or "" if none. */
export async function lastCloseAt(client: any): Promise<string> {
  const { data, error } = await client.from("activity_log").select("created_at").eq("action", "YEAR_CLOSE")
    .order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("Unable to load year records.");
  return data?.[0]?.created_at ?? "";
}
