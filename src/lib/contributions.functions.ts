import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requireAdmin() {
  const { getSession } = await import("./session.server");
  const session = await getSession();
  const s = session.data as Record<string, unknown>;
  if (!s || s.kind !== "admin") throw new Error("Admin only");
  return s.username as string;
}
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
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("contributions").insert(data);
    if (error) throw new Error(error.message);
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
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { data: row, error } = await supabaseAdmin
      .from("contributions")
      .update(patch)
      .eq("id", id)
      .select("member_id")
      .single();
    if (error) throw new Error(error.message);
    await log(admin, "Edited contribution", row.member_id);
    return { ok: true };
  });

export const deleteContribution = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("contributions")
      .select("member_id")
      .eq("id", data.id)
      .single();
    await supabaseAdmin.from("contributions").delete().eq("id", data.id);
    await log(admin, "Deleted contribution", row?.member_id ?? null);
    return { ok: true };
  });
