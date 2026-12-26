import { dbError } from "./db-error";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function log(admin: string, action: string, memberId: string | null, notes?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("activity_log").insert({ admin_username: admin, action, member_id: memberId, notes });
}

export const addContribution = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        member_id: z.string().uuid(),
        date: z.string().min(8).max(20),
        amount: z.number().positive(),
        notes: z.string().max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await (await import("./authorization.server")).requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("contributions").insert(data);
    if (error) throw dbError(error);
    await log(admin, "Added contribution", data.member_id, `${data.amount} on ${data.date}`);
    return { ok: true };
  });

export const updateContribution = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        date: z.string().min(8).max(20).optional(),
        amount: z.number().positive().optional(),
        notes: z.string().max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });

export const deleteContribution = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async () => {
    await (await import("./authorization.server")).requireAdmin();
    throw new Error("Financial history is read-only. Deleting or overwriting existing records is disabled.");
  });
