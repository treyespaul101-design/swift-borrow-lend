import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Year closes are stored as append-only activity_log rows; no records are changed.
export const YEAR_CLOSE = "YEAR_CLOSE";
export type YearClose = { year: number; date: string; collected: number; interest: number; payout: number; carryOver: number };

export async function readCloses(sb: any): Promise<YearClose[]> {
  const { data, error } = await sb.from("activity_log").select("notes").eq("action", YEAR_CLOSE).order("created_at");
  if (error) throw new Error("Unable to load year records.");
  return (data ?? []).map((r: any) => JSON.parse(r.notes));
}

const input = z.object({
  confirm: z.literal("CLOSE"),
  collected: z.number().finite(),
  interest: z.number().finite(),
  payout: z.number().finite().nonnegative(),
  carryOver: z.number().finite().nonnegative(),
});

export const closeYear = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
    // A close made in January belongs to the year that just ended.
    const year = Number(date.slice(0, 4)) - (date.slice(5, 7) === "01" ? 1 : 0);
    if ((await readCloses(supabaseAdmin)).some((c) => c.year === year)) throw new Error(`${year} is already closed.`);
    const { confirm: _, ...figures } = data;
    const { error } = await supabaseAdmin
      .from("activity_log")
      .insert({ admin_username: admin, action: YEAR_CLOSE, notes: JSON.stringify({ year, date, ...figures }) });
    if (error) throw new Error("The year was not closed. Please try again.");
    return { year };
  });

export const FUND_START = "FUND_START";

/** Latest owner-entered contribution start date, or "" if none. */
export async function readStart(sb: any): Promise<string> {
  const { data, error } = await sb.from("activity_log").select("notes").eq("action", FUND_START)
    .order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("Unable to load the start date.");
  return data?.[0]?.notes ?? "";
}

export const setStartDate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("activity_log")
      .insert({ admin_username: admin, action: FUND_START, notes: data.date });
    if (error) throw new Error("The start date was not saved.");
    return { date: data.date };
  });
