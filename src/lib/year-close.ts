import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
export const YEAR_CLOSE = "YEAR_CLOSE";
export const FUND_START = "FUND_START";
export type YearClose = { year: number; date: string; collected: number; interest: number; payout: number; carryOver: number };
export type YearPreview = { year: number; date: string; totals: { collected: number; interest: number; cash: number }; snapshot: Json; fingerprint: string; canClose: boolean };
export const closeYearInput = z.object({ year: z.number().int().min(2026), fingerprint: z.string().regex(/^[a-f0-9]{32}$/), carryOver: z.number().finite().nonnegative(), confirm: z.string() }).strict().superRefine((v, ctx) => {
  if (v.confirm !== `CLOSE ${v.year}`) ctx.addIssue({ code: "custom", message: `Type CLOSE ${v.year} to confirm.` });
});
export const startDateInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date") });
