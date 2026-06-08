import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CurrentUser =
  | { kind: "member"; memberId: string; memberCode: string }
  | { kind: "admin"; username: string }
  | null;

export const lookupMemberAccess = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) =>
    z.object({ code: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const code = data.code.trim().toUpperCase();
    const { count } = await supabaseAdmin.from("members").select("id", { count: "exact", head: true });

    if ((count ?? 0) === 0) {
      return {
        ok: false as const,
        message: "No member data found, please import seed data first",
      };
    }

    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id, member_code, status")
      .eq("member_code", code)
      .maybeSingle();

    if (!member) {
      return {
        ok: false as const,
        message: "Member code not found.",
      };
    }

    if ((member.status ?? "").toLowerCase() === "inactive") {
      return {
        ok: false as const,
        message: "Member code not found.",
      };
    }

    await supabaseAdmin.from("members").update({ last_login: new Date().toISOString() }).eq("id", member.id);

    return {
      ok: true as const,
      message: "Member login success",
      member: {
        memberId: member.id,
        memberCode: member.member_code,
      },
    };
  });
