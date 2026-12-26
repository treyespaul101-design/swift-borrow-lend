import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { correctionInput } from "./corrections";
import { financialTables } from "./financial-reads";

export const getCorrectionEntries = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ table: z.enum(financialTables) }).parse(input))
  .handler(async ({ data }) => {
    await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rows: Record<string, string | number | null>[] = [];
    const history: Record<string, string | number | null>[] = [];
    for (const [table, target] of [[data.table, rows], ["financial_corrections", history]] as const) {
      let offset = 0;
      for (;;) {
        const { data: page, error } = await supabaseAdmin.from(table).select("*").order("id").range(offset, offset + 499);
        if (error) throw new Error("Unable to load correction history. Please try again.");
        if (!page?.length) break;
        target.push(...page);
        offset += page.length;
      }
    }
    return { rows, history: history.filter(row => row["entry_table"] === data.table) };
  });

export const correctFinancialEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => correctionInput.parse(input))
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: replacementId, error } = await supabaseAdmin.rpc("correct_financial_entry", {
      _table: data.table, _id: data.id, _patch: data.patch, _reason: data.reason, _admin: admin,
    });
    if (error) throw new Error(error.message.includes("already corrected") ? "This entry has already been corrected. Refresh and select its replacement." : "Correction was not saved. Refresh the entries and check your amounts and date.");
    return { replacementId };
  });