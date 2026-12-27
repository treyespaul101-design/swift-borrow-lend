import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { closeYearInput, startDateInput, FUND_START, type YearPreview, type YearClose } from "./year-close";

export const previewYearClose = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("./authorization.server")).requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("preview_fund_year");
  if (error || !data) throw new Error("Unable to load a complete year preview.");
  return data as unknown as YearPreview;
});

export const closeYear = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => closeYearInput.parse(d))
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("close_fund_year", {
      _year: data.year, _fingerprint: data.fingerprint, _carry: data.carryOver, _admin: admin,
    });
    if (error || !result) throw new Error(error?.message ?? "The year was not closed.");
    return result as unknown as YearClose;
  });

export const listPastYears = createServerFn({ method: "GET" }).handler(async () => {
  await (await import("./authorization.server")).requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("fund_year_snapshots").select("year, closed_on, admin_username").order("year", { ascending: false });
  if (error) throw new Error("Unable to load past years.");
  return data ?? [];
});

export const getPastYear = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ year: z.number().int().min(2026) }).parse(d))
  .handler(async ({ data }) => {
    await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("fund_year_snapshots").select("year, closed_on, snapshot").eq("year", data.year).single();
    if (error || !row) throw new Error("Year snapshot not found.");
    return row;
  });

export const setStartDate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => startDateInput.parse(d))
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("activity_log")
      .insert({ admin_username: admin, action: FUND_START, notes: data.date });
    if (error) throw new Error("The start date was not saved.");
    return { date: data.date };
  });
