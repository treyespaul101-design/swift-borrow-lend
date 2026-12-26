import { z } from "zod";
import { financialTables } from "./financial-reads";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date");
export const correctionInput = z.object({
  table: z.enum(financialTables), id: z.string().uuid(), reason: z.string().trim().min(3).max(1000),
  patch: z.object({ date: date.optional(), loan_date: date.optional(), amount: z.number().finite().positive().optional(),
    principal: z.number().finite().positive().optional(), principal_paid: z.number().finite().nonnegative().optional(),
    interest_paid: z.number().finite().nonnegative().optional(), notes: z.string().max(500).nullable().optional(),
  }).strict(),
}).superRefine((value, ctx) => {
  const fields = value.table === "contributions" ? ["date", "amount", "notes"] : value.table.endsWith("payments")
    ? ["date", "principal_paid", ...(value.table === "personal_loan_payments" ? [] : ["interest_paid"]), "notes"]
    : ["loan_date", "principal", "notes"];
  if (!Object.keys(value.patch).length || Object.keys(value.patch).some(key => !fields.includes(key)))
    ctx.addIssue({ code: "custom", message: "Invalid correction fields" });
});